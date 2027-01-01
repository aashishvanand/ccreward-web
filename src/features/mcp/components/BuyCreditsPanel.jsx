"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Paper,
  Typography,
  Stack,
  Button,
  ButtonGroup,
  Alert,
  CircularProgress,
  Link as MuiLink,
} from "@mui/material";
import { ShoppingCart as ShoppingCartIcon } from "@mui/icons-material";
import {
  createMcpRazorpayOrder,
  createMcpStripeCheckoutSession,
  getMcpCredentialsStatus,
} from "@/core/services/mcpApi";
import { loadRazorpayScript } from "@/core/utils/loadRazorpayScript";
import { fetchCreditPackages } from "@/core/services/api";
import { useAuth } from "@/core/providers/AuthContext";
import { useRegion } from "@/core/providers/RegionContext";
import { getRegionConfig } from "@/core/config/regions";
import { toSafeHttpsUrl } from "@/core/utils/safeUrl";

const STRIPE_CHECKOUT_HOSTS = ["checkout.stripe.com"];

// Credit packs and prices come from ccreward-api (GET /v4/payments/packages); the last
// list the server sent for a region is kept as the fallback, never a typed-in copy.
const PACKS_CACHE_KEY = (region) => `mcpCreditPackages_${region}`;

const formatPrice = (amountMinor, currency) => {
  try {
    const digits = new Intl.NumberFormat(undefined, { style: "currency", currency })
      .resolvedOptions().maximumFractionDigits;
    const amount = amountMinor / 10 ** digits;
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      minimumFractionDigits: Number.isInteger(amount) ? 0 : digits,
    }).format(amount);
  } catch {
    return `${currency} ${amountMinor}`;
  }
};

const toPanelPackages = (data) =>
  (data?.packages || []).map((pkg) => ({
    id: pkg.id,
    label: `${pkg.credits} credits`,
    price: formatPrice(pkg.amountMinor, data.currency),
  }));

const readCachedPacks = (region) => {
  try {
    const cached = JSON.parse(localStorage.getItem(PACKS_CACHE_KEY(region)) || "null");
    return cached && Array.isArray(cached.packages) ? cached : null;
  } catch {
    return null;
  }
};

const POLL_INTERVAL_MS = 3000;
const POLL_TIMEOUT_MS = 45000;

// Read right before paying: credits from an earlier purchase may have arrived since the page
// loaded, and would otherwise look like this one's. One that arrives during the payment still
// does; telling them apart needs the API to report on a single order.
const readCreditLimit = async (uid) => {
  const { credits } = await getMcpCredentialsStatus({ onlyAsUid: uid });
  if (!Number.isFinite(credits?.limit)) {
    throw new Error("We couldn't check your credits, so checkout didn't start. Please try again.");
  }
  return credits.limit;
};

// The credit limit just before leaving for Stripe. The page reloads on the way back, and by then
// the credits may already be there, so the limit seen after the return proves nothing.
const STRIPE_BASELINE_KEY = "mcpCreditLimitBeforeCheckout";

const saveBaseline = (uid, limit) => {
  try { sessionStorage.setItem(STRIPE_BASELINE_KEY, JSON.stringify({ uid, limit })); } catch { /* storage blocked */ }
};

// null when it isn't known, or was another account's: the purchase can then not be confirmed here
const takeBaseline = (uid) => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STRIPE_BASELINE_KEY) || "null");
    sessionStorage.removeItem(STRIPE_BASELINE_KEY);
    return saved?.uid === uid && Number.isFinite(saved.limit) ? saved.limit : null;
  } catch {
    return null;
  }
};

/**
 * status: result of GET /v4/mcp/api-key, or null while loading. Its credits.limit only goes up when
 * a purchase lands (remaining also changes with use), so that is what shows the webhook has run.
 * onCreditsUpdated: called once credits increase, so the parent can refresh the other panels.
 */
function BuyCreditsPanel({ status, onCreditsUpdated }) {
  const creditLimit = status?.credits?.limit;
  const { region } = useRegion();
  const { user } = useAuth();
  const [packages, setPackages] = useState([]);
  const [packsState, setPacksState] = useState("loading"); // loading | ready | error

  useEffect(() => {
    if (!region) return;
    let cancelled = false;
    const cached = readCachedPacks(region);
    if (cached) {
      setPackages(toPanelPackages(cached));
      setPacksState("ready");
    } else {
      // Never leave another country's prices on screen
      setPackages([]);
      setPacksState("loading");
    }
    fetchCreditPackages(region.toLowerCase()).then((data) => {
      if (cancelled) return;
      if (data) {
        try { localStorage.setItem(PACKS_CACHE_KEY(region), JSON.stringify(data)); } catch {}
        setPackages(toPanelPackages(data));
        setPacksState("ready");
      } else if (!cached) {
        setPacksState("error");
      }
    });
    return () => { cancelled = true; };
  }, [region]);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [selectedPkg, setSelectedPkg] = useState(null);
  // idle | ordering | processing | done | timeout | cancelled | failed | error
  const [checkoutState, setCheckoutState] = useState("idle");
  const [error, setError] = useState(null);
  const pollTimer = useRef(null);
  const pollDeadline = useRef(null);

  const stopPolling = () => {
    if (pollTimer.current) {
      clearInterval(pollTimer.current);
      pollTimer.current = null;
    }
  };

  const startPolling = (baselineLimit) => {
    stopPolling();
    pollDeadline.current = Date.now() + POLL_TIMEOUT_MS;
    pollTimer.current = setInterval(async () => {
      try {
        const latest = await getMcpCredentialsStatus();
        if ((latest.credits?.limit ?? 0) > baselineLimit) {
          stopPolling();
          setCheckoutState("done");
          onCreditsUpdated?.(latest);
          return;
        }
      } catch {
        // Keep polling — transient errors shouldn't abort the wait.
      }
      if (Date.now() >= pollDeadline.current) {
        stopPolling();
        setCheckoutState("timeout");
      }
    }, POLL_INTERVAL_MS);
  };

  // Picks up the redirect back from Stripe-hosted Checkout (?checkout=success|cancelled
  // on this same page — set as success_url/cancel_url on the backend). Credits are
  // granted by the /webhook/stripe call, not this redirect, so we just resume polling.
  useEffect(() => {
    const checkout = searchParams.get("checkout");
    if (!checkout) return;

    if (checkout === "success") {
      const baseline = takeBaseline(user?.uid);
      if (baseline === null) {
        setCheckoutState("timeout");
      } else {
        setCheckoutState("processing");
        startPolling(baseline);
      }
    } else if (checkout === "cancelled") {
      takeBaseline(user?.uid);
      setCheckoutState("cancelled");
    }

    const params = new URLSearchParams(searchParams.toString());
    params.delete("checkout");
    router.replace(params.size ? `?${params.toString()}` : window.location.pathname);
    // Only run once, on the redirect back from Stripe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clean up the poll interval if the component unmounts mid-poll
  useEffect(() => stopPolling, []); // eslint-disable-line react-hooks/exhaustive-deps

  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const handleBuy = async (pkg) => {
    // Another account signing in replaces this panel, and must not get this one's checkout
    const uid = user?.uid;
    // pkg is the package object so the UI can show its label, not the id
    setSelectedPkg(pkg);
    setCheckoutState("ordering");
    setError(null);

    if (getRegionConfig(region)?.creditsCheckout === "stripe") {
      try {
        const limitBefore = await readCreditLimit(uid);
        const session = await createMcpStripeCheckoutSession(pkg.id, region, { onlyAsUid: uid });
        if (!mounted.current) return;
        const checkoutUrl = toSafeHttpsUrl(session?.url, STRIPE_CHECKOUT_HOSTS);
        if (!checkoutUrl) throw new Error("Checkout returned an unexpected link. Please try again.");
        saveBaseline(uid, limitBefore);
        window.location.href = checkoutUrl;
      } catch (err) {
        setError(err.message || "Failed to start checkout.");
        setCheckoutState("error");
      }
      return;
    }

    try {
      const limitBefore = await readCreditLimit(uid);
      const order = await createMcpRazorpayOrder(pkg.id, { onlyAsUid: uid });
      const Razorpay = await loadRazorpayScript();
      if (!mounted.current) return;

      let paymentFailed = false;
      const rzp = new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "ccreward",
        description: `${order.credits} MCP credits`,
        handler: () => {
          setCheckoutState("processing");
          startPolling(limitBefore);
        },
        modal: {
          ondismiss: () => {
            setCheckoutState((prev) => {
              if (prev !== "ordering") return prev;
              return paymentFailed ? "failed" : "idle";
            });
          },
        },
      });
      // Razorpay lets them try again in its own window, so this is only said once they close it
      rzp.on("payment.failed", () => { paymentFailed = true; });
      rzp.open();
    } catch (err) {
      setError(err.message || "Failed to start checkout.");
      setCheckoutState("error");
    }
  };

  return (
    <Paper elevation={2} sx={{ p: { xs: 3, sm: 4 }, borderRadius: 2 }}>
      <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
        <ShoppingCartIcon color="primary" />
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          Buy more credits
        </Typography>
      </Stack>

      {packsState === "loading" && (
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
          <CircularProgress size={18} />
          <Typography variant="body2" color="text.secondary">Loading credit packs...</Typography>
        </Stack>
      )}
      {packsState === "error" && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Credit packs couldn&apos;t load right now. Please refresh the page to try again.
        </Alert>
      )}

      {packsState === "ready" && packages.length === 0 && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Credit packs aren&apos;t available in your country yet.
        </Alert>
      )}

      <ButtonGroup variant="outlined" sx={{ mb: 2, flexWrap: "wrap", rowGap: 1 }}>
        {packages.map((pkg) => (
          <Button
            key={pkg.id}
            onClick={() => handleBuy(pkg)}
            disabled={
              creditLimit === undefined ||
              checkoutState === "ordering" ||
              checkoutState === "processing"
            }
          >
            {pkg.label} ({pkg.price})
          </Button>
        ))}
      </ButtonGroup>

      {status?.exists === false && packages.length > 0 && (
        <Typography variant="body2" color="text.secondary">
          Credits are added to your API key. Generate one above first, then buy.
        </Typography>
      )}

      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1, mb: 2 }}>
        Purchased credits are valid for 1 year from the date of purchase.
      </Typography>

      {checkoutState === "ordering" && (
        <Alert severity="info" icon={<CircularProgress size={18} />}>
          Opening checkout for {selectedPkg?.label ?? "credits"}...
        </Alert>
      )}
      {checkoutState === "processing" && (
        <Alert severity="info" icon={<CircularProgress size={18} />}>
          Processing — crediting your account. This usually takes a few seconds.
        </Alert>
      )}
      {checkoutState === "done" && <Alert severity="success">Credits added to your account.</Alert>}
      {checkoutState === "cancelled" && <Alert severity="info">Checkout was cancelled.</Alert>}
      {checkoutState === "timeout" && (
        <Alert severity="warning">
          We couldn&apos;t confirm your payment yet. If you were charged, your credits will appear
          within a few minutes. Check your bank before trying again. Still missing? Email{" "}
          <MuiLink href="mailto:support@ccreward.app" color="inherit">support@ccreward.app</MuiLink>.
        </Alert>
      )}
      {checkoutState === "failed" && (
        <Alert severity="error">Your payment didn&apos;t go through, so no credits were added.</Alert>
      )}
      {checkoutState === "error" && error && <Alert severity="error">{error}</Alert>}
    </Paper>
  );
}

export default BuyCreditsPanel;

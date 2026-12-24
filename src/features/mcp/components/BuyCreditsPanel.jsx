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
} from "@mui/material";
import { ShoppingCart as ShoppingCartIcon } from "@mui/icons-material";
import {
  createMcpRazorpayOrder,
  createMcpStripeCheckoutSession,
  getMcpCredentialsStatus,
} from "@/core/services/mcpApi";
import { loadRazorpayScript } from "@/core/utils/loadRazorpayScript";
import { fetchCreditPackages } from "@/core/services/api";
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

/**
 * currentCredits: status.credits.remaining before checkout, used as the baseline
 * to detect the webhook has landed. onCreditsUpdated: called with the fresh status
 * once credits increase, so the parent can refresh CredentialPanel/UsagePanel.
 */
function BuyCreditsPanel({ currentCredits, onCreditsUpdated }) {
  const { region } = useRegion();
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
  // idle | ordering | processing | done | timeout | cancelled | error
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

  const startPolling = (baselineCredits) => {
    pollDeadline.current = Date.now() + POLL_TIMEOUT_MS;
    pollTimer.current = setInterval(async () => {
      try {
        const latest = await getMcpCredentialsStatus();
        if ((latest.credits?.remaining ?? 0) > baselineCredits) {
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
      setCheckoutState("processing");
      startPolling(currentCredits ?? 0);
    } else if (checkout === "cancelled") {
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

  const handleBuy = async (pkg) => {
    // pkg is the package object so the UI can show its label, not the id
    setSelectedPkg(pkg);
    setCheckoutState("ordering");
    setError(null);

    if (getRegionConfig(region)?.creditsCheckout === "stripe") {
      try {
        const session = await createMcpStripeCheckoutSession(pkg.id, region);
        const checkoutUrl = toSafeHttpsUrl(session?.url, STRIPE_CHECKOUT_HOSTS);
        if (!checkoutUrl) throw new Error("Checkout returned an unexpected link. Please try again.");
        window.location.href = checkoutUrl;
      } catch (err) {
        setError(err.message || "Failed to start checkout.");
        setCheckoutState("error");
      }
      return;
    }

    try {
      const order = await createMcpRazorpayOrder(pkg.id);
      const Razorpay = await loadRazorpayScript();

      const rzp = new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "ccreward",
        description: `${order.credits} MCP credits`,
        handler: () => {
          setCheckoutState("processing");
          startPolling(currentCredits);
        },
        modal: {
          ondismiss: () => {
            setCheckoutState((prev) => (prev === "ordering" ? "idle" : prev));
          },
        },
      });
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
              currentCredits === undefined ||
              checkoutState === "ordering" ||
              checkoutState === "processing"
            }
          >
            {pkg.label} ({pkg.price})
          </Button>
        ))}
      </ButtonGroup>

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
          We couldn&apos;t confirm your payment within 45 seconds. If it went
          through, your credits will appear within a few minutes — otherwise
          no charge was made and you can try again. Still stuck? Contact support.
        </Alert>
      )}
      {checkoutState === "error" && error && <Alert severity="error">{error}</Alert>}
    </Paper>
  );
}

export default BuyCreditsPanel;

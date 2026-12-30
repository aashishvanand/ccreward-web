"use client";

import { calculationErrorMessage } from "@/core/utils/apiErrors";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Grid,
  InputAdornment,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Header from "@/shared/components/layout/Header";
import Footer from "@/shared/components/layout/Footer";
import PageHeader from "@/shared/components/layout/PageHeader";
import Link from "@/shared/components/NextLink";
import SignInGate from "@/shared/components/auth/SignInGate";
import LimitReachedCard from "@/shared/components/ui/LimitReachedCard";
import UsageRemainingBadge from "@/shared/components/ui/UsageRemainingBadge";
import { useAuth } from "@/core/providers/AuthContext";
import { useRegion } from "@/core/providers/RegionContext";
import { useAnalytics } from "@/core/hooks/useAnalytics";
import { useRegionRequests } from "@/core/hooks/useRegionRequests";
import useUsageLimit from "@/core/hooks/useUsageLimit";
import { calculateBestCard } from "@/core/services/api";
import { getUserCardsShared } from "@/core/services/userCards";
import { RateLimitedFeature } from "@/core/services/usageLimitService";
import { getCurrencySymbol } from "@/core/utils/currency";
import { INCOME_BRACKETS, fitsBracket } from "../incomeBrackets";
import { SPEND_CATEGORIES, cardKey, parseAmount } from "../spendPlan";
import SpendPlanResults from "./SpendPlanResults";

// The API compares at most this many cards in one search
const MAX_CARDS = 50;

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

function Planner({ user, region, candidates }) {
  const { trackFeatureUsage } = useAnalytics();
  const { remaining, limit } = useUsageLimit(RateLimitedFeature.BEST_CARD);
  const startRequest = useRegionRequests();
  const [cards, setCards] = useState(null);
  const [cardsFailed, setCardsFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [amounts, setAmounts] = useState({});
  const [bracketId, setBracketId] = useState("");
  const [plan, setPlan] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [limitOpen, setLimitOpen] = useState(false);
  // Rankings already paid for on this visit, so changing one amount only costs one search
  const rankings = useRef(new Map());

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    setCardsFailed(false);
    getUserCardsShared(user.uid, region).then(
      (loaded) => {
        if (!cancelled) setCards(loaded.filter((card) => card.bank && card.cardName));
      },
      () => {
        if (!cancelled) setCardsFailed(true);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [user, region, loadAttempt]);

  const bracket = INCOME_BRACKETS[region].find(({ id }) => id === bracketId);
  const own = (cards ?? []).slice(0, MAX_CARDS);
  const ownKeys = new Set(own.map(cardKey));
  // Suggestions go in the same search as their own cards, so they don't cost extra
  const suggestible = bracket
    ? candidates.filter((card) => !ownKeys.has(cardKey(card)) && fitsBracket(card, bracket)).slice(0, MAX_CARDS - own.length)
    : [];
  const compared = [...own, ...suggestible];
  const cardsId = compared.map(cardKey).sort().join(",");
  const rankingKey = ({ category, amount }) => `${category.id}|${amount}|${cardsId}`;

  const parsed = SPEND_CATEGORIES.map((category) => ({ category, amount: parseAmount(amounts[category.id]) }));
  const invalid = parsed.some(({ amount }) => Number.isNaN(amount));
  const entries = parsed.filter(({ amount }) => amount > 0);
  const searches = entries.filter((entry) => !rankings.current.has(rankingKey(entry))).length;
  const tooMany = remaining !== null && searches > remaining;
  const isLoading = progress !== null;
  const canCompare = cards !== null && compared.length >= 2 && entries.length > 0 && !invalid && !tooMany && !isLoading;

  const compare = async () => {
    const isStale = startRequest();
    setError(null);
    setLimitOpen(false);
    setProgress(0);
    const done = [];
    try {
      // One at a time: a refusal (limit reached, server error) stops the rest from being sent
      for (const entry of entries) {
        const key = rankingKey(entry);
        if (!rankings.current.has(key)) {
          const response = await calculateBestCard({
            cards: compared.map(({ bank, cardName }) => ({ bank, cardName })),
            mcc: entry.category.mcc,
            amount: entry.amount,
          });
          // The country changed or the page closed: don't spend the remaining searches
          if (isStale()) return;
          rankings.current.set(key, response.rankingByPoints ?? []);
        }
        done.push({ ...entry, results: rankings.current.get(key) });
        setProgress(done.length);
      }
      trackFeatureUsage("spend_simulator_compared", {
        categories_count: entries.length,
        cards_count: own.length,
        suggested_count: suggestible.length,
      });
    } catch (err) {
      if (isStale()) return;
      if (err.limitReached) setLimitOpen(true);
      else setError(calculationErrorMessage(err, "Something went wrong. Please try again."));
    }
    setPlan(done.length > 0 ? { entries: done, ownKeys, candidates: suggestible, asked: Boolean(bracket), missing: entries.slice(done.length).map((e) => e.category.label) } : null);
    setProgress(null);
  };

  return (
    <Stack spacing={3}>
      <Paper elevation={2} sx={{ p: { xs: 2, sm: 4 }, borderRadius: 2 }}>
        <Stack
          component="form"
          noValidate
          spacing={3}
          onSubmit={(e) => {
            e.preventDefault();
            if (canCompare) compare();
          }}
        >
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2 }}>
            <Typography variant="h6" component="h2">Your spending in a month</Typography>
            {user && <UsageRemainingBadge remaining={remaining} limit={limit} />}
          </Box>

          <TextField
            select
            fullWidth
            label="Your income in a year, before tax"
            value={bracketId}
            onChange={(e) => setBracketId(e.target.value)}
            disabled={isLoading}
            helperText="Used to suggest cards you're likely to qualify for. It isn't saved."
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          >
            <MenuItem value="">Prefer not to say (compare only my cards)</MenuItem>
            {INCOME_BRACKETS[region].map(({ id, label }) => (
              <MenuItem key={id} value={id}>{label}</MenuItem>
            ))}
          </TextField>

          <Grid container spacing={2}>
            {parsed.map(({ category, amount }) => (
              <Grid key={category.id} size={{ xs: 12, sm: 6, md: 4 }}>
                <TextField
                  fullWidth
                  label={category.label}
                  value={amounts[category.id] ?? ""}
                  onChange={(e) => {
                    const { value } = e.target;
                    setAmounts((prev) => ({ ...prev, [category.id]: value }));
                  }}
                  disabled={isLoading}
                  error={Number.isNaN(amount)}
                  helperText={Number.isNaN(amount) ? "Enter an amount, such as 5000" : undefined}
                  slotProps={{
                    htmlInput: { inputMode: "decimal", autoComplete: "off" },
                    input: { startAdornment: <InputAdornment position="start">{getCurrencySymbol(region)}</InputAdornment> },
                  }}
                />
              </Grid>
            ))}
          </Grid>

          {cardsFailed && (
            <Alert
              severity="error"
              action={<Button color="inherit" size="small" onClick={() => setLoadAttempt((n) => n + 1)}>Try again</Button>}
            >
              Your cards couldn&apos;t be loaded.
            </Alert>
          )}
          {cards && compared.length < 2 && (
            <Alert severity="info" action={<Button color="inherit" size="small" component={Link} href="/my-cards">My Cards</Button>}>
              Choose your income to see cards that could suit you, or add at least 2 cards to My Cards to compare them.
            </Alert>
          )}
          <LimitReachedCard feature={RateLimitedFeature.BEST_CARD} open={limitOpen} onDismiss={() => setLimitOpen(false)} />
          {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}

          {user && (
            <Box>
              <Button type="submit" variant="contained" fullWidth disabled={!canCompare} sx={{ height: 48 }}>
                {isLoading ? <CircularProgress size={24} color="inherit" aria-label="Comparing your cards" /> : "Compare cards"}
              </Button>
              <Typography
                variant="body2"
                aria-live="polite"
                sx={{ mt: 1, textAlign: "center", color: tooMany ? "error.main" : "text.secondary" }}
              >
                {isLoading
                  ? `${progress} of ${entries.length} categories done`
                  : tooMany
                    ? `This needs ${plural(searches, "Best Card search", "Best Card searches")} and you have ${remaining} left today. Clear some categories to continue.`
                    : searches > 0
                      ? `This uses ${plural(searches, "Best Card search", "Best Card searches")}, one for each category.`
                      : "Each category you fill in uses one of your daily Best Card searches."}
              </Typography>
            </Box>
          )}
        </Stack>
      </Paper>

      {plan && !isLoading && <SpendPlanResults plan={plan} region={region} />}
    </Stack>
  );
}

/**
 * Compares the visitor's saved cards over a month of spending, and suggests others that fit their
 * income (issue #227). candidates: CANDIDATE_CARDS, per region.
 */
export default function SpendSimulator({ candidates }) {
  const { user, loading } = useAuth();
  const { region } = useRegion();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <Header />
      <Container component="main" id="main" sx={{ mt: 4, mb: 4, flexGrow: 1 }}>
        <PageHeader
          title="Spend Simulator"
          subtitle="Enter what you spend in a month to see which card to use for each category, and which cards could earn you more."
        />
        {loading || !region ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <CircularProgress aria-label="Loading" />
          </Box>
        ) : (
          <>
            <SignInGate action="compare your cards" feature={RateLimitedFeature.BEST_CARD} sx={{ mb: 3 }} />
            {/* A new account or country starts again: cards, currency and results all differ */}
            <Planner key={`${user?.uid ?? ""}|${region}`} user={user} region={region} candidates={candidates[region]} />
          </>
        )}
      </Container>
      <Footer />
    </Box>
  );
}

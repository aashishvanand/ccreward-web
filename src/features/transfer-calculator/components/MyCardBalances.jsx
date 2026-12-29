"use client";

import { Alert, Box, Button, CircularProgress, InputAdornment, TextField, Typography } from "@mui/material";
import NextLink from "@/shared/components/NextLink";
import { bankDisplayName } from "@/core/utils/bankNames";
import { searchesNeeded } from "../myCardRoutes";

/**
 * An optional points balance for each saved card.
 * cards: null while loading. balances: { [card id]: points }.
 */
const MyCardBalances = ({ cards, error, onRetry, balances, onBalanceChange }) => {
  if (error) {
    return (
      <Alert severity="error" action={<Button color="inherit" size="small" onClick={onRetry}>Retry</Button>}>
        Couldn&apos;t load your cards.
      </Alert>
    );
  }
  if (!cards) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
        <CircularProgress size={28} aria-label="Loading your cards" />
      </Box>
    );
  }
  if (cards.length === 0) {
    return (
      <Alert
        severity="info"
        action={<Button component={NextLink} href="/my-cards" color="inherit" size="small">My Cards</Button>}
      >
        You have no saved cards in this country yet. Add them in My Cards first.
      </Alert>
    );
  }

  const searches = searchesNeeded(cards.length);
  return (
    // Balances stay out of Clarity's session recordings
    <Box role="group" aria-labelledby="my-card-balances" data-clarity-mask="true">
      <Typography id="my-card-balances" variant="subtitle1" sx={{ fontWeight: 600 }}>
        Your points (optional)
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
        Balances are saved only in this browser, not in your account or the apps, and are removed when you
        sign out. A search sends them to work out the result, without storing them. If cards share one
        balance, enter it on just one of them.
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
        {cards.map((card) => (
          <TextField
            key={card.id}
            label={`${bankDisplayName(card.bank)} ${card.cardName}`}
            value={balances[card.id] ?? ""}
            onChange={(event) => {
              // Whole points; people paste them as "12,500" or "12,500.00"
              const digits = event.target.value.split(".")[0].replace(/\D/g, "").slice(0, 12);
              onBalanceChange(card.id, digits === "" ? undefined : Number(digits));
            }}
            autoComplete="off"
            slotProps={{
              htmlInput: { inputMode: "numeric" },
              input: { startAdornment: <InputAdornment position="start">Pts</InputAdornment> },
            }}
          />
        ))}
      </Box>
      {searches > 1 && (
        <Typography variant="body2" sx={{ color: "text.secondary", mt: 2 }}>
          With {cards.length} cards, each search counts as {searches} transfer searches.
        </Typography>
      )}
    </Box>
  );
};

export default MyCardBalances;

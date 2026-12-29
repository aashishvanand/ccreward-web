"use client";

import { Button, Paper, Stack, Typography } from "@mui/material";
import PropTypes from "prop-types";
import Link from "@/shared/components/NextLink";
import CardSlots from "@/features/cards/components/CardSlots";

/** Shown in place of the form while there are fewer than two cards, so nobody fills it in for nothing. */
const MoreCardsNeeded = ({ cards }) => {
  const [card] = cards;
  const calculatorLink = card
    ? `/calculator?${new URLSearchParams({ bank: card.bank, card: card.cardName })}`
    : "/calculator";

  return (
    <Paper
      elevation={2}
      sx={{ p: { xs: 3, sm: 5 }, borderRadius: 2, maxWidth: 720, mx: "auto", textAlign: "center" }}
    >
      <Typography variant="h5" component="h2" sx={{ fontWeight: "bold" }}>
        {card ? "Add one more card to compare" : "Add two cards to compare"}
      </Typography>
      <Typography sx={{ color: "text.secondary", mt: 1, mb: 3 }}>
        Best Card needs two cards to show which one earns more.
      </Typography>
      <CardSlots
        cards={cards}
        doneText="In My Cards"
        emptySlots={[
          { title: "Your first card", text: "Any bank" },
          { title: card ? "Your next card" : "Your second card", text: "Any bank" },
        ]}
      />
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{ mt: 3, justifyContent: "center" }}
      >
        <Button component={Link} href="/my-cards?add=1" variant="contained">
          Add a card
        </Button>
        <Button component={Link} href={calculatorLink}>
          Calculate for one card
        </Button>
      </Stack>
    </Paper>
  );
};

MoreCardsNeeded.propTypes = {
  cards: PropTypes.arrayOf(PropTypes.shape({ bank: PropTypes.string, cardName: PropTypes.string })).isRequired,
};

export default MoreCardsNeeded;

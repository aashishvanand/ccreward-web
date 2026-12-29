"use client";

import { Box, Typography } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PropTypes from "prop-types";

// Best Card compares at least this many
export const CARDS_TO_COMPARE = 2;

/**
 * The two places Best Card needs filled: a card with a check mark, or what goes there next.
 * emptySlots: { title, text } for each place, used where there's no card yet
 */
const CardSlots = ({ cards, doneText, emptySlots }) => (
  <Box
    component="ul"
    sx={{
      display: "grid",
      gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
      gap: 1.5,
      p: 0,
      m: 0,
      listStyle: "none",
      textAlign: "left",
    }}
  >
    {emptySlots.map((slot, index) => {
      const card = cards[index];
      return (
        <Box
          component="li"
          key={slot.title}
          sx={[
            { display: "flex", alignItems: "center", gap: 1.5, p: 1.5, borderRadius: 2, border: 1 },
            card
              ? (theme) => ({
                  borderColor: "success.main",
                  bgcolor: `rgba(${theme.vars.palette.success.mainChannel} / 0.1)`,
                })
              : { borderColor: "divider", borderStyle: "dashed" },
          ]}
        >
          {card ? (
            <CheckCircleIcon color="success" />
          ) : (
            <Box
              aria-hidden
              sx={{
                width: 24,
                height: 24,
                flexShrink: 0,
                borderRadius: "50%",
                border: 1,
                borderColor: "divider",
                display: "grid",
                placeItems: "center",
                typography: "caption",
                color: "text.secondary",
              }}
            >
              {index + 1}
            </Box>
          )}
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle2" sx={{ overflowWrap: "anywhere" }}>
              {card ? `${card.bank} ${card.cardName}` : slot.title}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {card ? doneText : slot.text}
            </Typography>
          </Box>
        </Box>
      );
    })}
  </Box>
);

CardSlots.propTypes = {
  cards: PropTypes.arrayOf(PropTypes.shape({ bank: PropTypes.string, cardName: PropTypes.string })).isRequired,
  doneText: PropTypes.string.isRequired,
  emptySlots: PropTypes.arrayOf(PropTypes.shape({ title: PropTypes.string, text: PropTypes.string })).isRequired,
};

export default CardSlots;

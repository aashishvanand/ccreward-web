"use client";

import { Box, Typography } from "@mui/material";
import PropTypes from "prop-types";
import { useRegion } from "@/core/providers/RegionContext";
import { cardWorth, formatWorth, hasWorth } from "../cardWorth";

const nameOf = ({ bank, cardName }) => `${bank} ${cardName}`;

/** "HDFC Infinia Metal earns ₹112 more than your next card". cards: one ranking, best first */
const ValueLead = ({ cards, metric }) => {
  const { region } = useRegion();
  if (!hasWorth(metric)) return null;

  const [top, next] = cards.filter((card) => cardWorth(card, metric) > 0);
  if (!next) return null;

  const topWorth = cardWorth(top, metric);
  const nextWorth = cardWorth(next, metric);
  // Rounded again: 2.3 - 1.1 is 1.1999999999999997
  const lead = Math.round((topWorth - nextWorth) * 100) / 100;
  if (lead < 0) return null;

  const format = (worth) => formatWorth(worth, metric, region);
  const prefix = metric === "value" ? "Worth " : "";

  return (
    <Box
      sx={(theme) => ({
        p: 2,
        borderRadius: 2,
        border: 1,
        borderColor: "success.main",
        bgcolor: `rgba(${theme.vars.palette.success.mainChannel} / 0.1)`,
      })}
    >
      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
        {lead > 0
          ? `${nameOf(top)} earns ${format(lead)} more than your next card`
          : `${nameOf(top)} and ${nameOf(next)} earn the same`}
      </Typography>
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {lead > 0
          ? `${prefix}${format(topWorth)}, against ${format(nextWorth)} with ${nameOf(next)}`
          : `${prefix}${format(topWorth)} each`}
      </Typography>
    </Box>
  );
};

ValueLead.propTypes = {
  cards: PropTypes.arrayOf(PropTypes.object).isRequired,
  metric: PropTypes.string.isRequired,
};

export default ValueLead;

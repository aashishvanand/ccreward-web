"use client";

import { useMemo, useState } from "react";
import { Alert, Box, Grid, InputAdornment, TextField, Typography } from "@mui/material";
import { formatRegionMoney } from "@/core/config/regions";
import { getCurrencySymbol } from "@/core/utils/currency";
import { calculateBreakEven, chargeableFee, getFeeWaiver } from "../feeBreakEven";

const DEFAULT_REWARD_PERCENT = "1";

// "1,00,000" and "1.5" are both fine; anything else is NaN
const parseAmount = (text) => (text.trim() === "" ? NaN : Number(text.replace(/,/g, "")));

/** True when the card has a yearly fee to work out. */
export const hasBreakEven = (annualFees) => chargeableFee(annualFees) !== null;

/** Whether a card's rewards cover its annual fee. goals: the card's goals from the API. */
function FeeBreakEven({ annualFees, goals, country }) {
  const [monthlyText, setMonthlyText] = useState("");
  const [percentText, setPercentText] = useState(DEFAULT_REWARD_PERCENT);

  const fee = chargeableFee(annualFees);
  const waiverSpend = useMemo(() => getFeeWaiver(goals), [goals]);
  if (fee === null) return null;

  const monthlySpend = parseAmount(monthlyText);
  const rewardPercent = parseAmount(percentText);
  const monthlyInvalid = monthlyText.trim() !== "" && !(monthlySpend >= 0 && Number.isFinite(monthlySpend));
  const percentInvalid = !(rewardPercent > 0 && rewardPercent <= 100);

  const money = (amount) => formatRegionMoney(amount, country);
  const { breakEvenSpend, yearly } = calculateBreakEven({
    fee,
    waiverSpend,
    rewardPercent: percentInvalid ? 0 : rewardPercent,
    monthlySpend: monthlyInvalid ? NaN : monthlySpend,
  });

  return (
    <Box>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            fullWidth
            label="Your monthly spend on this card"
            value={monthlyText}
            onChange={(e) => setMonthlyText(e.target.value)}
            error={monthlyInvalid}
            helperText={monthlyInvalid ? "Enter an amount, such as 25000" : "Leave out rent, fuel and anything else that earns nothing"}
            slotProps={{
              htmlInput: { inputMode: "decimal" },
              input: { startAdornment: <InputAdornment position="start">{getCurrencySymbol(country.toUpperCase())}</InputAdornment> },
            }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            fullWidth
            label="What your rewards are worth"
            value={percentText}
            onChange={(e) => setPercentText(e.target.value)}
            error={percentInvalid}
            helperText={percentInvalid ? "Enter a percentage above 0, up to 100" : "Your estimate, as a share of what you spend"}
            slotProps={{
              htmlInput: { inputMode: "decimal" },
              input: { endAdornment: <InputAdornment position="end">%</InputAdornment> },
            }}
          />
        </Grid>
      </Grid>

      <Box aria-live="polite">
        {breakEvenSpend !== null && (
          <Typography sx={{ mb: 1 }}>
            At {rewardPercent}% back, rewards cover the {money(fee)} annual fee once you spend{" "}
            <strong>{money(breakEvenSpend)} a year</strong> (about {money(Math.ceil(breakEvenSpend / 12))} a month).
          </Typography>
        )}
        {waiverSpend !== null && (
          <Typography sx={{ mb: 1 }}>
            The fee is waived if you spend <strong>{money(waiverSpend)} a year</strong> (about{" "}
            {money(Math.ceil(waiverSpend / 12))} a month).
          </Typography>
        )}
        {yearly && !percentInvalid && (
          <Alert severity={yearly.net >= 0 ? "success" : "info"} sx={{ mt: 2 }}>
            {`You'd spend ${money(yearly.spend)} a year and earn about ${money(yearly.rewards)} in rewards. `}
            {yearly.feeWaived
              ? "That's enough to have the fee waived."
              : yearly.net >= 0
                ? `That's ${money(yearly.net)} more than the fee.`
                : `That's ${money(-yearly.net)} less than the fee.`}
            {yearly.extraMonthlyForWaiver !== null &&
              ` Spending about ${money(yearly.extraMonthlyForWaiver)} more a month would have the fee waived.`}
          </Alert>
        )}
      </Box>

      <Typography variant="caption" component="p" sx={{ color: "text.secondary", mt: 2 }}>
        An estimate. It leaves out taxes on the fee, reward caps, welcome gifts, milestone bonuses and lounge
        visits. Some spends may not count towards a waiver, and banks often apply it to the next year&apos;s fee.
      </Typography>
    </Box>
  );
}

export default FeeBreakEven;

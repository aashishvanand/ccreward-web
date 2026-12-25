// Annual fee break-even for the signed-in card page (issue #228). The reward value is the
// visitor's own estimate: what a point is worth depends on how they redeem it.

// "Fee Waiver", "Renewal Fee Waiver", "Fee Waiver (Visa)", "100% Annual Fee Reversal". First-year,
// joining, monthly, fuel and partial waivers don't clear the yearly fee.
const WAIVER_NAME = /^((annual |renewal )?fee waiver( \([^)]*\))?|100% annual fee reversal)$/i;

/**
 * Yearly spend that waives the annual fee, or null if the card has no such goal.
 * goals: GET /v4/goals. Where it differs by network, the highest limit is returned.
 */
export function getFeeWaiver(goals) {
  const waivers = (goals || []).filter(
    (g) =>
      g.period === "annual" &&
      g.spendsNeeded > 0 &&
      (!g.spendCategories || g.spendCategories.includes("All")) &&
      WAIVER_NAME.test(g.name?.trim() ?? "")
  );
  if (waivers.length === 0) return null;
  return waivers.reduce((a, b) => (b.spendsNeeded > a.spendsNeeded ? b : a)).spendsNeeded;
}

/** The fee as a positive number, or null when it's free or unknown ("NA"). */
export const chargeableFee = (annualFees) =>
  typeof annualFees === "number" && annualFees > 0 ? annualFees : null;

/**
 * fee: yearly fee; waiverSpend: from getFeeWaiver; rewardPercent: reward value per 100 spent;
 * monthlySpend: optional. Amounts are whole-year figures in the card's currency.
 */
export function calculateBreakEven({ fee, waiverSpend, rewardPercent, monthlySpend }) {
  const breakEvenSpend = rewardPercent > 0 ? Math.ceil((fee * 100) / rewardPercent) : null;
  if (!(monthlySpend > 0)) return { breakEvenSpend, yearly: null };

  const spend = monthlySpend * 12;
  const rewards = (spend * Math.max(rewardPercent || 0, 0)) / 100;
  const feeWaived = waiverSpend != null && spend >= waiverSpend;
  return {
    breakEvenSpend,
    yearly: {
      spend,
      rewards,
      feeWaived,
      net: rewards - (feeWaived ? 0 : fee),
      extraMonthlyForWaiver:
        waiverSpend != null && !feeWaived ? Math.ceil((waiverSpend - spend) / 12) : null,
    },
  };
}

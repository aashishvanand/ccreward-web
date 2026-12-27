// Plain table logic for the milestones page: one row per milestone, and one row for a card
// that has none, couldn't be found or didn't load.

export const PERIODS = [
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "annual", label: "Yearly" },
];

const periodIndex = (period) => {
  const index = PERIODS.findIndex(({ value }) => value === period);
  return index === -1 ? PERIODS.length : index;
};

export const periodLabel = (period) => PERIODS.find(({ value }) => value === period)?.label ?? period ?? null;

/** results: from fetchGoalsForCards, one per card in the same order. */
export const buildMilestoneRows = (cards, results, displayBank) =>
  cards.flatMap(({ bank, cardName }, cardIndex) => {
    const { goals, error, failed } = results[cardIndex];
    const base = { bank, cardName, card: `${displayBank(bank)} ${cardName}` };
    const cardKey = `${bank}|${cardName}`;
    if (failed) return [{ ...base, key: cardKey, status: "failed" }];
    if (error || !goals.length) {
      return [{ ...base, key: cardKey, status: error ? "error" : "none" }];
    }
    return goals.map((goal, i) => {
      // ["All"] means every spend counts, apart from the excluded categories
      const only = (goal.spendCategories ?? []).filter((category) => category !== "All");
      return {
        ...base,
        key: `${cardKey}|${i}`,
        status: "goal",
        name: goal.name || `Milestone ${i + 1}`,
        amount: Number.isFinite(goal.spendsNeeded) ? goal.spendsNeeded : null,
        period: goal.period ?? null,
        only,
        excluded: [...new Set(goal.excludedMCCs ?? [])],
      };
    });
  });

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const byCard = (a, b) => collator.compare(a.card, b.card);

const COMPARE = {
  card: byCard,
  name: (a, b) => collator.compare(a.name, b.name),
  amount: (a, b) => a.amount - b.amount,
  period: (a, b) => periodIndex(a.period) - periodIndex(b.period),
};

/**
 * Filtered and sorted rows. A filter asks for milestones, so it leaves out cards without one.
 * Rows with nothing to compare (no milestone, unknown amount) stay last in both directions.
 */
export const selectRows = (rows, { period = "", maxAmount = null, sortBy = "card", direction = "ascending" }) => {
  const kept = rows.filter((row) => {
    if (!period && maxAmount === null) return true;
    if (row.status !== "goal") return false;
    if (period && row.period !== period) return false;
    return maxAmount === null || (row.amount !== null && row.amount <= maxAmount);
  });
  const comparable = (row) =>
    sortBy === "card" || (row.status === "goal" && (sortBy !== "amount" || row.amount !== null));
  const factor = direction === "ascending" ? 1 : -1;
  return kept.sort((a, b) => {
    const [canA, canB] = [comparable(a), comparable(b)];
    if (canA !== canB) return canA ? -1 : 1;
    return (canA ? factor * COMPARE[sortBy](a, b) : 0) || byCard(a, b);
  });
};

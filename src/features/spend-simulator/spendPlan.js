// Spend simulator maths (issue #227). The rewards come from POST /v4/calculateBestCard, one call
// per category; this file only picks winners and adds up.

// Each category is priced as one purchase at a typical merchant code. No code = "any other shop".
export const SPEND_CATEGORIES = [
  { id: "groceries", label: "Groceries", mcc: "5411" },
  { id: "dining", label: "Dining", mcc: "5812" },
  { id: "shopping", label: "Shopping", mcc: "5311" },
  { id: "flights", label: "Flights", mcc: "4511" },
  { id: "hotels", label: "Hotels", mcc: "7011" },
  { id: "fuel", label: "Fuel", mcc: "5541" },
  { id: "utilities", label: "Utility bills", mcc: "4900" },
  { id: "insurance", label: "Insurance", mcc: "6300" },
  { id: "other", label: "Everything else", mcc: null },
];

export const cardKey = ({ bank, cardName }) => `${bank}|${cardName}`;

/** "1,00,000" -> 100000; blank -> 0; anything else that isn't an amount -> NaN. */
export const parseAmount = (text) => {
  const value = Number((text ?? "").replace(/[,\s]/g, "") || 0);
  return Number.isFinite(value) && value >= 0 ? value : NaN;
};

const positive = (value) => (Number(value) > 0 ? Number(value) : 0);

/**
 * What one API result is worth. Same rules the API ranks by: cashback counts in full, points at
 * the card's redemption value, and miles cards have no cash value.
 * metric: "value" (the country's currency) or "miles"
 */
export const resultWorth = (result, metric) => {
  const { cardType, cashback, miles, cashbackValue } = result;
  if (metric === "miles") {
    if (cardType === "miles") return positive(miles);
    return cardType === "cashback" ? 0 : positive(cashbackValue?.airMiles);
  }
  if (cardType === "miles") return 0;
  if (cardType === "cashback") return positive(cashback);
  return positive(cardType === "hybrid" && cashback) || positive(cashbackValue?.cashValue);
};

/**
 * entries: [{ category, amount, results }], results being one API ranking (any order).
 * Returns the best card per category (null when none earns anything), the total from using those
 * cards, and what each card would earn on its own, highest first.
 */
export function summarizePlan(entries, metric) {
  const cards = new Map();
  const categories = entries.map(({ category, amount, results }) => {
    let best = null;
    for (const result of results) {
      const worth = resultWorth(result, metric);
      const key = cardKey(result);
      const card = cards.get(key) ?? { bank: result.bank, cardName: result.cardName, total: 0, earnsMiles: false, failed: false };
      card.total += worth;
      if (result.cardType === "miles") card.earnsMiles = true;
      // The API returns a failed card as a zero; don't pass that off as "earns nothing"
      if (result.rateType === "error") card.failed = true;
      cards.set(key, card);
      if (worth > (best?.worth ?? 0)) {
        best = { bank: result.bank, cardName: result.cardName, worth, rewardText: result.rewardText };
      }
    }
    return { category, amount, best };
  });
  return {
    categories,
    spend: entries.reduce((sum, { amount }) => sum + amount, 0),
    total: categories.reduce((sum, { best }) => sum + (best?.worth ?? 0), 0),
    cards: [...cards.values()].sort((a, b) => b.total - a.total),
  };
}

/**
 * Cards worth adding to the ones they have. A card only counts for what it earns beyond their own
 * best card in each category, less its yearly fee; otherwise the highest-rate premium card would
 * always come first. Miles can't be netted against a fee, so there the fee is only shown.
 * candidates: [{ bank, cardName, income, fee }]. Returns the ones that gain, best first.
 */
export function suggestCards(entries, ownKeys, candidates, metric) {
  return candidates
    .map((card) => {
      let monthly = 0;
      const categories = [];
      for (const { category, results } of entries) {
        const worthOf = (result) => resultWorth(result, metric);
        const own = Math.max(0, ...results.filter((r) => ownKeys.has(cardKey(r))).map(worthOf));
        const result = results.find((r) => cardKey(r) === cardKey(card));
        const gain = result ? worthOf(result) - own : 0;
        if (gain > 0) {
          monthly += gain;
          categories.push(category.label);
        }
      }
      return { ...card, categories, yearlyGain: monthly * 12 - (metric === "value" ? (card.fee ?? 0) : 0) };
    })
    .filter(({ categories, yearlyGain }) => categories.length > 0 && yearlyGain >= 1)
    .sort((a, b) => b.yearlyGain - a.yearlyGain);
}

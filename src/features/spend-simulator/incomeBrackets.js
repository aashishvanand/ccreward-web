// Yearly income brackets per region, and which cards to suggest in each (issue #227).
// maxFee stands in for a card whose income requirement we don't have: without it a premium card
// would be suggested to everyone. It's our own rough cut-off, not a bank rule, so the page says
// when a requirement isn't known.
const LAKH = 100000;
export const INCOME_BRACKETS = {
  IN: [
    { id: "a", label: "Under ₹3 lakh", min: 0, maxFee: 500 },
    { id: "b", label: "₹3 lakh to ₹6 lakh", min: 3 * LAKH, maxFee: 1500 },
    { id: "c", label: "₹6 lakh to ₹12 lakh", min: 6 * LAKH, maxFee: 5000 },
    { id: "d", label: "₹12 lakh to ₹18 lakh", min: 12 * LAKH, maxFee: 10000 },
    { id: "e", label: "₹18 lakh to ₹25 lakh", min: 18 * LAKH, maxFee: 15000 },
    { id: "f", label: "₹25 lakh or more", min: 25 * LAKH, maxFee: Infinity },
  ],
  SG: [
    { id: "a", label: "Under S$30,000", min: 0, maxFee: 100 },
    { id: "b", label: "S$30,000 to S$65,000", min: 30000, maxFee: 200 },
    { id: "c", label: "S$65,000 to S$80,000", min: 65000, maxFee: 350 },
    { id: "d", label: "S$80,000 to S$120,000", min: 80000, maxFee: 600 },
    { id: "e", label: "S$120,000 or more", min: 120000, maxFee: Infinity },
  ],
};

/**
 * Whether to suggest a card in this bracket. Compared with the bottom of the bracket, so everyone
 * in it meets a known requirement. card: { income, fee }, null = unknown; income 0 = none needed.
 */
export const fitsBracket = ({ income, fee }, { min, maxFee }) =>
  income !== null ? income <= min : fee !== null && fee <= maxFee;

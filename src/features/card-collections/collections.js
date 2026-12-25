// Cards that share a public fact, e.g. no annual fee: which pages exist and which cards are on
// them. Built from cardSummary_<region>.json. Also imported by the sitemap and llms.txt scripts,
// so keep it free of aliases and dependencies.

const UNLIMITED = 999;
const MAX_LOW_MARKUP = 2; // percent
const MIN_CARDS = 5; // fewer isn't worth a page

export const isUnlimited = (access) => Object.values(access ?? {}).some((n) => n >= UNLIMITED);

// Lowest first; a value we don't have goes last, never first as if it were zero
const lowest = (field) => (a, b) => (a[field] ?? Infinity) === (b[field] ?? Infinity)
  ? 0
  : (a[field] ?? Infinity) - (b[field] ?? Infinity);

const byName = (a, b) => `${a.bank} ${a.cardName}`.localeCompare(`${b.bank} ${b.cardName}`, "en");

const COLLECTIONS = [
  {
    slug: "no-annual-fee",
    name: "No annual fee credit cards",
    // null means unknown, so it doesn't match
    matches: (c) => c.annualFee === 0,
    order: ["foreignTransactionFee"],
  },
  {
    slug: "low-forex-markup",
    name: "Low forex markup credit cards",
    matches: (c) => c.foreignTransactionFee != null && c.foreignTransactionFee <= MAX_LOW_MARKUP,
    order: ["foreignTransactionFee", "annualFee"],
  },
  {
    slug: "unlimited-lounge-access",
    name: "Unlimited airport lounge access credit cards",
    matches: (c) => isUnlimited(c.lounge?.domestic) || isUnlimited(c.lounge?.international),
    order: ["annualFee"],
  },
];

/** The region's collections as [{ slug, name, cards }], cards being summary rows in display order. */
export function getCollections(summaries = []) {
  return COLLECTIONS.map(({ slug, name, matches, order }) => ({
    slug,
    name,
    cards: summaries.filter(matches).sort((a, b) => {
      for (const field of order) {
        const diff = lowest(field)(a, b);
        if (diff !== 0) return diff;
      }
      return byName(a, b);
    }),
  })).filter(({ cards }) => cards.length >= MIN_CARDS);
}

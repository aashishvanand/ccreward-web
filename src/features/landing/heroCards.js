// Hero card selection, shared by the server (first render) and LandingPage (later rotations).
// No "use client": the region page imports it to put the hero images in the initial HTML.

const HERO_BANKS = {
  IN: ["HDFC", "ICICI", "SBI", "Axis", "AMEX", "YESBank", "SC", "Kotak", "IDFCFirst", "HSBC",
    "OneCard", "RBL", "IndusInd", "IDBI", "Federal", "BOB", "AU"],
  SG: ["DBS", "POSB", "UOB", "OCBC", "Maybank", "CIMB", "AMEX", "Citi", "HSBC", "SC", "BOC", "Trust"],
};

export const HERO_CARD_COUNT = 3;

/** Horizontal cards from the region's main banks. region: "IN" | "SG" (other values: no bank filter). */
export function heroCandidates(images, region) {
  const banks = HERO_BANKS[region?.toUpperCase()];
  return (images || []).filter(
    (card) => card.orientation === "horizontal" && (!banks || banks.includes(card.bank))
  );
}

/**
 * The fixed set for a session's first landing render: deterministic, so the server and
 * client agree and the LCP image doesn't change after paint. Only the fields HeroCard reads.
 */
export function initialHeroCards(images, region) {
  return heroCandidates(images, region)
    .slice(0, HERO_CARD_COUNT)
    .map(({ id, bank, cardName }) => ({ id, bank, cardName }));
}

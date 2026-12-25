import { regionName } from "@/core/config/regions";
import { collectionComparison } from "@/features/card/cardComparison";
import { isUnlimited } from "./collections";

// Heading and text for the collection pages. Every number is counted from the card data.

const countKnown = (summaries, field) => summaries.filter((c) => c[field] != null).length;

function mostCommon(values) {
  const counts = new Map();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

const CONTENT = {
  "no-annual-fee": (cards, summaries, country) => {
    const noJoiningFee = cards.filter((c) => c.joiningFee === 0).length;
    return {
      heading: `Credit Cards With No Annual Fee in ${country}`,
      description: `${cards.length} credit cards in ${country} with no annual fee. Compare joining fees, airport lounge access and foreign currency markup.`,
      lead: `${cards.length} credit cards in ${country} have no annual fee, and ${noJoiningFee === cards.length ? "all" : noJoiningFee} of them have no joining fee either.`,
      omit: ["Annual fee"],
      notes: [
        "Listed by foreign currency markup, lowest first.",
        `Based on the ${countKnown(summaries, "annualFee")} of ${summaries.length} cards whose annual fee we have. Other cards may waive their fee if you spend enough in a year.`,
      ],
    };
  },
  "low-forex-markup": (cards, summaries, country) => {
    const known = summaries.map((c) => c.foreignTransactionFee).filter((v) => v != null);
    return {
      heading: `Low Forex Markup Credit Cards in ${country}`,
      description: `${cards.length} credit cards in ${country} with a foreign currency markup of 2% or less, including cards with zero markup. Compare fees and lounge access.`,
      lead: `${cards.length} credit cards in ${country} charge a foreign currency markup of 2% or less. Across all cards, the most common markup is ${mostCommon(known)}%.`,
      notes: [
        "Listed by markup, then by annual fee, lowest first. Taxes on the markup are extra.",
        `Based on the ${known.length} of ${summaries.length} cards whose markup we have, so other cards may qualify too.`,
      ],
    };
  },
  "unlimited-lounge-access": (cards, summaries, country) => {
    const both = cards.filter((c) => isUnlimited(c.lounge?.domestic) && isUnlimited(c.lounge?.international)).length;
    return {
      heading: `Credit Cards With Unlimited Lounge Access in ${country}`,
      description: `${cards.length} credit cards in ${country} with unlimited airport lounge visits. Compare annual fees, lounge limits and foreign currency markup.`,
      lead: `${cards.length} credit cards in ${country} offer unlimited airport lounge visits.${both > 0 ? ` ${both} of them cover both domestic and international lounges.` : ""}`,
      omit: ["International airport lounges"],
      notes: [
        "Listed by annual fee, lowest first.",
        "Banks may require a minimum spend before lounge visits are free, and guests often cost extra. Check the card's terms.",
      ],
    };
  },
};

/** Everything a collection page shows. Plain data: it crosses the client boundary. */
export function buildCollectionPage(region, { slug, cards }, summaries) {
  const { heading, description, lead, omit, notes } = CONTENT[slug](cards, summaries, regionName(region));
  return {
    heading,
    description,
    notes,
    comparison: collectionComparison(region, { title: "Compare the cards", lead, cards, omit }, summaries),
  };
}

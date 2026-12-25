// Server only (reads the large card data): the cards the simulator may suggest, per region.
// They are the cards ranked on the top-cards pages, most often ranked first.
import { REGION_CODES } from "@/core/config/regions";
import { CARD_SUMMARIES } from "@/core/data/cardSummaries";
import { TOP_CARDS_DATA } from "@/features/top-cards/topCardsServerData";
import { cardKey } from "./spendPlan";

// Ranked, but not something a salary alone gets you: they come with a banking relationship or
// airline status, or are for businesses.
const NEVER_SUGGEST = new Set([
  "Axis|Burgundy Private",
  "HDFC|Biz Black Metal Edition",
  "HSBC|Premier",
  "IDFCFirst|Wealth",
  "IndusInd|Pioneer Heritage",
  "IndusInd|Pioneer Private",
  "YesBank|Private",
  "AMEX|Singapore Airlines HighFlyer Business",
  "AMEX|Singapore Airlines PPS Club",
  "AMEX|Singapore Airlines Solitaire PPS",
  "OCBC|Premier",
  "UOB|Privilege Banking",
]);

function candidatesFor(slug) {
  const timesRanked = new Map();
  for (const { cards } of Object.values(TOP_CARDS_DATA[slug].categories)) {
    for (const card of cards) timesRanked.set(cardKey(card), (timesRanked.get(cardKey(card)) ?? 0) + 1);
  }
  return CARD_SUMMARIES[slug]
    .filter((card) => timesRanked.has(cardKey(card)) && !NEVER_SUGGEST.has(cardKey(card)))
    .sort((a, b) => timesRanked.get(cardKey(b)) - timesRanked.get(cardKey(a)))
    .map(({ bank, cardName, incomeRequirement, annualFee, joiningFee }) => ({
      bank,
      cardName,
      income: incomeRequirement ?? null,
      fee: annualFee ?? joiningFee ?? null,
    }));
}

/** { IN: [{ bank, cardName, income, fee }], SG: [...] } */
export const CANDIDATE_CARDS = Object.fromEntries(REGION_CODES.map((code) => [code, candidatesFor(code.toLowerCase())]));

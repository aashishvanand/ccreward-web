// What a card's result is worth, for the bars and the lead line. Only for the "value" and "miles"
// rankings: points from different banks aren't the same unit, so they can't share a scale.
import { getRegionConfig } from "@/core/config/regions";
import { resultWorth } from "@/features/spend-simulator/spendPlan";

export const hasWorth = (metric) => metric === "value" || metric === "miles";

/** The worth as it's shown: whole from 100 up, with decimals below. null for a card that failed. */
export const cardWorth = (card, metric) => {
  if (card.rateType === "error") return null;
  const worth = resultWorth(card, metric);
  return worth >= 100 ? Math.round(worth) : Math.round(worth * 100) / 100;
};

export const formatWorth = (worth, metric, region) => {
  const { locale, currency } = getRegionConfig(region) ?? getRegionConfig("IN");
  if (metric === "miles") {
    return `${new Intl.NumberFormat(locale).format(worth)} ${worth === 1 ? "mile" : "miles"}`;
  }
  const digits = Number.isInteger(worth) ? 0 : 2;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(worth);
};

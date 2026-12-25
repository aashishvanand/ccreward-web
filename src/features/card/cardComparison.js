import { bankDisplayName } from "@/core/utils/bankNames";
import { cardPath } from "@/core/utils/slug";
import { regionName } from "@/core/config/regions";
import { buildCardFacts, findCardSummary } from "./cardFacts";

// Comparison table and summary text for the public category and bank pages, built on the
// server from the same public facts as the card pages (cardFacts.js). Plain data only: it
// crosses the client boundary. A fact we don't have stays null, so it is never shown as zero.

const COLUMNS = [
  "Joining fee",
  "Annual fee",
  "Domestic airport lounges",
  "International airport lounges",
  "Foreign currency markup",
];

const MAX_NAMED = 3;

const listNames = (names) => new Intl.ListFormat("en", { type: "conjunction" }).format(names);

function buildRows(cards, summaries, region) {
  return cards.map(({ bank, cardName }) => {
    const facts = buildCardFacts(findCardSummary(summaries, bank, cardName), region);
    return {
      name: `${bankDisplayName(bank)} ${cardName}`,
      url: cardPath(region, bank, cardName),
      values: Object.fromEntries(facts.map(({ label, value }) => [label, value])),
    };
  });
}

// "3 of these 14 cards have no annual fee: A, B and C." Names a few, never implies a full list.
function countSentence(rows, matches, claim) {
  if (matches.length === 0 || rows.length < 2) return null;
  const names = matches.slice(0, MAX_NAMED).map((r) => r.name);
  const verb = matches.length === 1 ? claim.one : claim.many;
  const intro = matches.length > MAX_NAMED ? ", including " : ": ";
  return `${matches.length} of these ${rows.length} cards ${verb}${intro}${listNames(names)}.`;
}

// omit: labels of facts the page is already about
function factSentences(rows, omit = []) {
  const known = (label, value) => (omit.includes(label) ? [] : rows.filter((r) => r.values[label] === value));
  return [
    countSentence(rows, known("Annual fee", "Free"), {
      one: "has no annual fee",
      many: "have no annual fee",
    }),
    countSentence(rows, known("Foreign currency markup", "Nil"), {
      one: "charges no foreign currency markup",
      many: "charge no foreign currency markup",
    }),
    countSentence(rows, known("International airport lounges", "Unlimited"), {
      one: "has unlimited international lounge access",
      many: "have unlimited international lounge access",
    }),
  ];
}

function buildComparison(title, lead, rows, omit) {
  // A column with no known value for any card says nothing
  const columns = COLUMNS.filter((label) => rows.some((r) => r.values[label] != null));
  return {
    title,
    summary: [lead, ...factSentences(rows, omit)].filter(Boolean).join(" "),
    columns,
    rows: rows.map(({ name, url, values }) => ({
      name,
      url,
      cells: columns.map((label) => values[label] ?? null),
    })),
  };
}

/** Category page. Cards are in rank order, except "Newly Added", which is by date. */
export function categoryComparison(region, categoryName, cards = [], summaries = []) {
  const rows = buildRows(cards, summaries, region);
  if (rows.length === 0) return null;
  const country = regionName(region);

  if (categoryName === "Newly Added") {
    return buildComparison(
      "Compare newly added cards",
      `Credit cards in ${country} added to ccreward in the last 3 months.`,
      rows
    );
  }

  const [first, ...rest] = rows.slice(0, MAX_NAMED).map((r) => r.name);
  const followed = rest.length > 0 ? `, followed by the ${listNames(rest)}` : "";
  return buildComparison(
    `Compare the top cards for ${categoryName}`,
    `ccreward's top pick for ${categoryName} in ${country} is the ${first}${followed}, ranked by reward value.`,
    rows
  );
}

/** Collection page (features/card-collections): cards that share a fact, in the given order. */
export function collectionComparison(region, { title, lead, cards, omit }, summaries = []) {
  return buildComparison(title, lead, buildRows(cards, summaries, region), omit);
}

/** Bank page: every card from the bank. */
export function bankComparison(region, bank, cardNames = [], summaries = []) {
  const rows = buildRows(cardNames.map((cardName) => ({ bank, cardName })), summaries, region);
  if (rows.length === 0) return null;
  const name = bankDisplayName(bank);
  return buildComparison(
    `Compare ${name} credit cards`,
    `ccreward covers ${rows.length} ${name} credit ${rows.length === 1 ? "card" : "cards"} in ${regionName(region)}.`,
    rows
  );
}

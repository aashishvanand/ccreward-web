// No "@/" imports: scripts/generate-sitemap.js loads this file in plain Node.

const words = (name) => name.split(" ");
const familyKey = (name) => words(name).slice(0, 2).join(" ").toLowerCase();

/**
 * Versions of one card from the same bank: names that start with the same two words, such as
 * "Shoppers Stop Black", "Shoppers Stop Gold" and "Shoppers Stop Platinum".
 * Returns { name: "Shoppers Stop", cards }, or null when the card has no other version.
 */
export function getCardFamily(cardName, bankCards = []) {
  if (words(cardName).length < 2) return null;
  const cards = bankCards.filter((c) => familyKey(c) === familyKey(cardName));
  if (cards.length < 2) return null;

  // Every leading word they share: "Miles & More World", not "Miles &"
  const [first, ...rest] = cards.map(words);
  const differs = first.findIndex((w, i) => rest.some((r) => r[i]?.toLowerCase() !== w.toLowerCase()));
  return { name: (differs === -1 ? first : first.slice(0, differs)).join(" "), cards };
}

// The category rankings and the card list are edited separately, so names can differ in case or
// spacing ("CITI Cashback+" / "Citi CashBack+", "Simply Cash" / "SimplyCash"), and a ranking can
// name a card the list no longer has. Relative import: also used by the build scripts.
import { slugify } from '../../core/utils/slug.js';

const compact = (name) => slugify(name).replace(/-/g, '');

/**
 * Returns the categories with every card under the exact bank and card names in `issuers`.
 * Cards that aren't in the list are left out: they have no page, so links to them would 404.
 */
export function resolveCategories(categories, issuers) {
    const known = new Map(
        Object.entries(issuers).flatMap(([bank, { cards = [] }]) =>
            cards.map((cardName) => [`${compact(bank)}|${compact(cardName)}`, { bank, cardName }])
        )
    );
    return Object.fromEntries(
        Object.entries(categories).map(([name, category]) => [
            name,
            {
                ...category,
                cards: (category.cards || []).flatMap((card) => {
                    const match = known.get(`${compact(card.bank)}|${compact(card.cardName)}`);
                    return match ? [{ ...card, ...match }] : [];
                }),
            },
        ])
    );
}

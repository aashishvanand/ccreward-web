/** The most cards POST /v4/transfer/routes takes in one call. Each call counts as one Transfers use. */
export const MAX_SOURCES = 20;

/** How many calls (and Transfers uses) a search over this many cards takes. */
export const searchesNeeded = (cardCount) => Math.ceil(cardCount / MAX_SOURCES);

const isRouteFor = (card) => (route) => route.bank === card.bank && route.cards.includes(card.cardName);

// The order the API uses inside one call: best rate, then direct, then fastest
const byRate = (a, b) =>
    b.target_points_per_source_point - a.target_points_per_source_point
    || Number(b.is_direct) - Number(a.is_direct)
    || (a.transfer_time_hours ?? Infinity) - (b.transfer_time_hours ?? Infinity);

/**
 * Routes from the user's own cards to a program, in as many calls as the cards need.
 *
 * cards: saved cards ({ id, bank, cardName }). balances: { [card id]: points }.
 * search: findTransferRoutes. isStale: true once the answer is no longer wanted.
 *
 * Returns { target, target_points, routes, received, shortfall, noRoute, notSearched, error }.
 * received is null without a balance on any card that has a route. When a later call fails, the
 * answer so far is returned with the error and the cards it leaves out. Throws if the first fails.
 */
export async function findMyCardRoutes({ cards, balances, target, targetPoints, search, isStale = () => false }) {
    // Cards with a balance first, so a search cut short by the daily limit still covers them
    const hasBalance = (card) => balances[card.id] !== undefined;
    const ordered = [...cards.filter(hasBalance), ...cards.filter((card) => !hasBalance(card))];

    const routes = [];
    let searched = 0;
    let error = null;
    while (searched < ordered.length && !isStale()) {
        const batch = ordered.slice(searched, searched + MAX_SOURCES);
        try {
            const data = await search({
                target,
                ...(targetPoints > 0 && { target_points: targetPoints }),
                sources: batch.map((card) => ({
                    bank: card.bank,
                    card: card.cardName,
                    ...(hasBalance(card) && { points: balances[card.id] }),
                })),
            });
            routes.push(...data.routes);
        } catch (err) {
            if (searched === 0) throw err;
            error = err;
            break;
        }
        searched += batch.length;
    }

    const counted = routes.filter((route) => typeof route.target_points_received === 'number');
    const received = counted.length > 0
        ? counted.reduce((sum, route) => sum + route.target_points_received, 0)
        : null;

    return {
        target,
        target_points: targetPoints > 0 ? targetPoints : null,
        routes: routes.sort(byRate),
        received,
        shortfall: received !== null && targetPoints > 0 ? Math.max(0, targetPoints - received) : null,
        noRoute: ordered.slice(0, searched).filter((card) => !routes.some(isRouteFor(card))),
        notSearched: ordered.slice(searched),
        error,
    };
}

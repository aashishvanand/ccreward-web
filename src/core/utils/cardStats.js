// Card and bank counts per region, computed from the build-time data files.
// Import only from server components: it pulls in the full cards JSON.
import { CARDS } from '@/core/data/cards';

const countCards = ({ issuers }) =>
    Object.values(issuers).reduce((total, issuer) => total + (issuer.cards?.length || 0), 0);

// ALL is shown before the visitor's region is known (server HTML on `/`), so crawlers see
// real numbers instead of placeholders. Banks in more than one country count once.
export const getCardStats = () => {
    const regions = Object.entries(CARDS).map(([slug, data]) => [
        slug.toUpperCase(),
        { cards: countCards(data), banks: Object.keys(data.issuers).length },
    ]);
    return {
        ...Object.fromEntries(regions),
        ALL: {
            cards: regions.reduce((total, [, { cards }]) => total + cards, 0),
            banks: new Set(Object.values(CARDS).flatMap(({ issuers }) => Object.keys(issuers))).size,
        },
    };
};

// Card and bank counts per region, computed from the build-time data files.
// Import only from server components: it pulls in the full cards JSON.
import cardsIN from '@/data/cards_in.json';
import cardsSG from '@/data/cards_sg.json';

const count = (cardsData) => {
    const issuers = Object.values(cardsData?.issuers || {});
    return {
        cards: issuers.reduce((total, issuer) => total + (issuer.cards?.length || 0), 0),
        banks: issuers.length,
    };
};

// ALL is shown before the visitor's region is known (server HTML on `/`), so crawlers see
// real numbers instead of placeholders. Banks in both countries count once.
export const getCardStats = () => {
    const IN = count(cardsIN);
    const SG = count(cardsSG);
    const banks = new Set([...Object.keys(cardsIN?.issuers || {}), ...Object.keys(cardsSG?.issuers || {})]).size;
    return { IN, SG, ALL: { cards: IN.cards + SG.cards, banks } };
};

// Build-time data for the top-cards server pages (src/data is filled by scripts/fetch-static-data.js).
import { REGION_SLUGS } from '@/core/config/regions';
import { CARDS } from '@/core/data/cards';
import { CARD_CATEGORIES } from '@/core/data/cardCategories';
import { CARD_IMAGES } from '@/core/data/cardImages';
import { resolveCategories } from './resolveCategories';

const cardKey = (c) => `${c.bank.toLowerCase()}|${c.cardName.toLowerCase()}`;

// Only the images for cards that appear in some category, and only the fields TopCardsPage reads,
// so each page inlines ~5-10 KB instead of every card image in the region. All categories (not just
// the current one) because the hook keeps server data when the category dropdown changes.
function imagesForCategories(categories, images) {
    const wanted = new Set(Object.values(categories).flatMap((c) => c.cards || []).map(cardKey));
    return images
        .filter((img) => wanted.has(cardKey(img)))
        .map(({ id, bank, cardName, orientation }) => ({ id, bank, cardName, orientation }));
}

export const TOP_CARDS_DATA = Object.fromEntries(REGION_SLUGS.map((slug) => {
    const categories = resolveCategories(CARD_CATEGORIES[slug], CARDS[slug].issuers);
    return [slug, { categories, images: imagesForCategories(categories, CARD_IMAGES[slug]) }];
}));

export function getTopCardsData(region = 'in') {
    return TOP_CARDS_DATA[region?.toLowerCase()] ?? TOP_CARDS_DATA.in;
}

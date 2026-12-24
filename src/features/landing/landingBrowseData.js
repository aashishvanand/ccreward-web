// Server-side data for the landing page's browse links (bank and category pages), passed down as
// props so the server HTML for /in and /sg links to the right region's pages without bundling
// the full card lists into the client.
import { REGION_CODES } from '@/core/config/regions';
import { CARDS } from '@/core/data/cards';
import { CARD_CATEGORIES } from '@/core/data/cardCategories';
import { BANK_IMAGES } from '@/core/data/bankImages';

function forRegion(cards, categories, bankImages) {
    const withLogo = new Set(bankImages.map((b) => b.bank.toLowerCase()));
    return {
        categories: Object.keys(categories),
        // BankSection shows logos; banks without one get a lettered tile so every bank page is linked
        banksWithoutLogo: Object.entries(cards.issuers)
            .filter(([bank]) => !withLogo.has(bank.toLowerCase()))
            .map(([bank, { cards: list = [] }]) => ({ bank, count: list.length })),
    };
}

export function getLandingBrowseData() {
    return Object.fromEntries(REGION_CODES.map((code) => {
        const slug = code.toLowerCase();
        return [code, forRegion(CARDS[slug], CARD_CATEGORIES[slug], BANK_IMAGES[slug])];
    }));
}

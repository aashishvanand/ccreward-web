import { bankDisplayName } from '@/core/utils/bankNames';
import { cardPath, categoryPath } from '@/core/utils/slug';

const BASE_URL = 'https://ccreward.app';

export const collectionPage = (name, path, items) => ({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name,
    url: `${BASE_URL}${path}`,
    mainEntity: {
        '@type': 'ItemList',
        numberOfItems: items.length,
        itemListElement: items.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.name,
            url: `${BASE_URL}${item.path}`,
        })),
    },
});

/** /{region}/top-cards: the list of categories */
export const topCardsJsonLd = (region, countryName, categories) =>
    collectionPage(
        `Top Credit Cards in ${countryName}`,
        `/${region}/top-cards`,
        Object.keys(categories).map((name) => ({ name, path: categoryPath(region, name) }))
    );

/** /{region}/top-cards/{category}: the category's cards, in rank order */
export const topCardsCategoryJsonLd = (region, countryName, categoryName, cards = []) =>
    collectionPage(
        categoryName === 'Newly Added'
            ? `Newly Added Credit Cards in ${countryName}`
            : `Best Credit Cards for ${categoryName} in ${countryName}`,
        categoryPath(region, categoryName),
        cards.map(({ bank, cardName }) => ({
            name: `${bankDisplayName(bank)} ${cardName}`,
            path: cardPath(region, bank, cardName),
        }))
    );

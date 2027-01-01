import { regionName, regionStaticParams, regionAlternates } from '@/core/config/regions';
import { Suspense } from 'react';
import TopCardsPage from '@/features/top-cards/components/TopCardsPage';
import { generateMetadata as generateMetadataHelper, pageMetadata, commonMetadata } from '@/shared/components/seo';
import PerformanceWrapper from '@/shared/components/PerformanceWrapper';

import { bankDisplayName } from '@/core/utils/bankNames';
import { categoryPath, collectionPath, transferPartnersPath } from '@/core/utils/slug';
import { CARD_SUMMARIES } from '@/core/data/cardSummaries';
import { getCollections } from '@/features/card-collections/collections';
import { serializeJsonLd } from '@/core/utils/jsonLd';
import { topCardsJsonLd } from '@/features/top-cards/topCardsJsonLd';
import { getTopCardsData as getData } from '@/features/top-cards/topCardsServerData';

// Unknown regions (/us/howto, /IN/top-cards) are 404s, not duplicate pages
export const dynamicParams = false;

export const generateStaticParams = regionStaticParams;

export async function generateMetadata({ params }) {
    const { region } = await params;
    const countryName = regionName(region);

    let title = `Top Credit Cards in ${countryName} - Compare Best Rewards Cards`;
    let description = `Discover and compare the best credit cards in ${countryName}. Find cards with the highest rewards, cashback, and benefits for your spending habits.`;

    return generateMetadataHelper({
        ...pageMetadata.topCards,
        title,
        description,
        path: `/${region}/top-cards`,
        alternateLanguages: regionAlternates((slug) => `/${slug}/top-cards`, commonMetadata.baseUrl),
    });
}

export default async function TopCards({ params }) {
    const { region } = await params;

    const countryName = regionName(region);
    const { categories, images } = getData(region);

    // "Newly Added" is sorted by date, so its first card isn't a top pick
    const categoryLinks = Object.entries(categories).map(([name, { cards: [top] }]) => ({
        name,
        url: categoryPath(region, name),
        topPick: top && name !== 'Newly Added' ? `${bankDisplayName(top.bank)} ${top.cardName}` : null,
    }));

    const featureLinks = getCollections(CARD_SUMMARIES[region]).map(({ slug, name, cards }) => ({
        name,
        url: collectionPath(region, slug),
        count: cards.length,
    }));
    featureLinks.push({ name: 'Airline and hotel transfer partners', url: transferPartnersPath(region) });

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: serializeJsonLd(topCardsJsonLd(region, countryName, categories)) }}
            />
        <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
            <PerformanceWrapper name="top_cards_page">
                <TopCardsPage
                    initialCategories={categories}
                    initialCardImages={images}
                    initialRegion={region}
                    categoryLinks={categoryLinks}
                    featureLinks={featureLinks}
                />
            </PerformanceWrapper>
        </Suspense>
        </>
    );
}

import { Suspense } from 'react';
import TopCardsPage from '@/features/top-cards/components/TopCardsPage';
import { generateMetadata as generateMetadataHelper, pageMetadata, commonMetadata } from '@/shared/components/seo';
import PerformanceWrapper from '@/shared/components/PerformanceWrapper';

import { serializeJsonLd } from '@/core/utils/jsonLd';
import { topCardsJsonLd } from '@/features/top-cards/topCardsJsonLd';
import { getTopCardsData as getData } from '@/features/top-cards/topCardsServerData';

// Unknown regions (/us/howto, /IN/top-cards) are 404s, not duplicate pages
export const dynamicParams = false;

export async function generateStaticParams() {
    return [
        { region: 'in' },
        { region: 'sg' },
    ];
}

export async function generateMetadata({ params }) {
    const { region } = await params;
    const countryName = region === 'sg' ? 'Singapore' : 'India';

    let title = `Top Credit Cards in ${countryName} - Compare Best Rewards Cards`;
    let description = `Discover and compare the best credit cards in ${countryName}. Find cards with the highest rewards, cashback, and benefits for your spending habits.`;

    return generateMetadataHelper({
        ...pageMetadata.topCards,
        title,
        description,
        path: `/${region}/top-cards`,
        alternateLanguages: {
            'en-IN': `${commonMetadata.baseUrl}/in/top-cards`,
            'en-SG': `${commonMetadata.baseUrl}/sg/top-cards`,
        },
    });
}

export default async function TopCards({ params }) {
    const { region } = await params;

    const countryName = region === 'sg' ? 'Singapore' : 'India';
    const { categories, images } = getData(region);

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: serializeJsonLd(topCardsJsonLd(region, countryName, categories)) }}
            />
        <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
            <PerformanceWrapper name="top_cards_page">
                <TopCardsPage initialCategories={categories} initialCardImages={images} initialRegion={region} />
            </PerformanceWrapper>
        </Suspense>
        </>
    );
}

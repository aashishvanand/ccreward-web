import { REGION_SLUGS, regionAlternates, regionName } from '@/core/config/regions';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import TopCardsPage from '@/features/top-cards/components/TopCardsPage';
import { generateMetadata as generateMetadataHelper, pageMetadata, commonMetadata } from '@/shared/components/seo';
import PerformanceWrapper from '@/shared/components/PerformanceWrapper';
import { slugify, findBySlug, categoryPath } from '@/core/utils/slug';

import { serializeJsonLd } from '@/core/utils/jsonLd';
import { categoryComparison } from '@/features/card/cardComparison';
import { topCardsCategoryJsonLd } from '@/features/top-cards/topCardsJsonLd';
import { CARD_SUMMARIES } from '@/core/data/cardSummaries';
import { TOP_CARDS_DATA as DATA, getTopCardsData as getData } from '@/features/top-cards/topCardsServerData';

export const dynamicParams = false;

// Resolves a category slug ("food-and-dining", or a legacy "Food%20%26%20Dining")
// to its display name for the region, or undefined if the region doesn't have it.
function resolveCategory(region, category) {
    const regionData = DATA[region];
    return regionData ? findBySlug(Object.keys(regionData.categories), category) : undefined;
}

export async function generateStaticParams() {
    return Object.entries(DATA).flatMap(([region, { categories }]) =>
        Object.keys(categories).map(name => ({ region, category: slugify(name) }))
    );
}

// Bing reports longer titles as an error. The root layout adds the suffix.
const MAX_TITLE_LENGTH = 70;
const TITLE_SUFFIX = ' | ccreward';

// The year is left out when it doesn't fit
const bestCardsTitle = (categoryName, countryName) => {
    const title = `Best Credit Cards for ${categoryName} in ${countryName}`;
    const withYear = `${title} ${new Date().getFullYear()}`;
    return withYear.length + TITLE_SUFFIX.length <= MAX_TITLE_LENGTH ? withYear : title;
};

export async function generateMetadata({ params }) {
    const { category, region } = await params;
    const categoryName = resolveCategory(region, category);
    if (!categoryName) return {};

    const countryName = regionName(region);

    const isNew = categoryName === 'Newly Added';
    const title = isNew
        ? `Newly Added Credit Cards in ${countryName} - ${new Date().getFullYear()}`
        : bestCardsTitle(categoryName, countryName);
    const description = isNew
        ? `Credit cards in ${countryName} added to ccreward in the last 3 months. Compare their rewards and benefits.`
        : `Find the best credit cards for ${categoryName} in ${countryName}. Compare top rated cards for ${categoryName} spending and maximize your rewards.`;

    // hreflang only when the category exists in every region
    const alternateLanguages = REGION_SLUGS.every((slug) => resolveCategory(slug, category))
        ? regionAlternates((slug) => categoryPath(slug, categoryName), commonMetadata.baseUrl)
        : null;

    return generateMetadataHelper({
        ...pageMetadata.topCards,
        title,
        description,
        path: categoryPath(region, categoryName),
        alternateLanguages,
    });
}

export default async function TopCardsCategory({ params }) {
    const { region, category } = await params;
    const categoryName = resolveCategory(region, category);
    if (!categoryName) {
        notFound();
    }

    const countryName = regionName(region);
    const { categories, images } = getData(region);

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: serializeJsonLd(topCardsCategoryJsonLd(region, countryName, categoryName, categories[categoryName].cards)) }}
            />
        <Suspense fallback={<div style={{ minHeight: '100vh' }} />}>
            <PerformanceWrapper name="top_cards_category_page">
                <TopCardsPage
                    initialCategories={categories}
                    initialCardImages={images}
                    initialCategory={categoryName}
                    initialRegion={region}
                    comparison={categoryComparison(region, categoryName, categories[categoryName].cards, CARD_SUMMARIES[region])}
                />
            </PerformanceWrapper>
        </Suspense>
        </>
    );
}

import { notFound } from 'next/navigation';
import { REGION_SLUGS, regionAlternates, regionName } from '@/core/config/regions';
import { CARD_SUMMARIES } from '@/core/data/cardSummaries';
import { bankDisplayName } from '@/core/utils/bankNames';
import { serializeJsonLd } from '@/core/utils/jsonLd';
import { cardPath, collectionPath } from '@/core/utils/slug';
import { getCollections } from '@/features/card-collections/collections';
import { buildCollectionPage } from '@/features/card-collections/collectionContent';
import CardCollectionPage from '@/features/card-collections/components/CardCollectionPage';
import { collectionPage } from '@/features/top-cards/topCardsJsonLd';
import { generateMetadata as generateMetadataHelper, commonMetadata } from '@/shared/components/seo';

export const dynamicParams = false;

const BY_REGION = Object.fromEntries(
    REGION_SLUGS.map((region) => [region, getCollections(CARD_SUMMARIES[region])])
);

const findCollection = (region, slug) => BY_REGION[region]?.find((c) => c.slug === slug);

export async function generateStaticParams() {
    return Object.entries(BY_REGION).flatMap(([region, collections]) =>
        collections.map(({ slug }) => ({ region, collection: slug }))
    );
}

export async function generateMetadata({ params }) {
    const { region, collection: slug } = await params;
    const collection = findCollection(region, slug);
    if (!collection) return {};
    const { heading, description } = buildCollectionPage(region, collection, CARD_SUMMARIES[region]);

    return generateMetadataHelper({
        title: `${heading} - ${new Date().getFullYear()}`,
        description,
        path: collectionPath(region, slug),
        // hreflang only when the page exists in every region
        alternateLanguages: REGION_SLUGS.every((r) => findCollection(r, slug))
            ? regionAlternates((r) => collectionPath(r, slug), commonMetadata.baseUrl)
            : null,
    });
}

export default async function CardCollection({ params }) {
    const { region, collection: slug } = await params;
    const collection = findCollection(region, slug);
    if (!collection) notFound();

    const { heading, notes, comparison } = buildCollectionPage(region, collection, CARD_SUMMARIES[region]);
    const relatedLinks = [
        ...BY_REGION[region]
            .filter((c) => c.slug !== slug)
            .map((c) => ({ name: c.name, url: collectionPath(region, c.slug) })),
        { name: `Top cards by spend category in ${regionName(region)}`, url: `/${region}/top-cards` },
    ];
    const jsonLd = collectionPage(
        heading,
        collectionPath(region, slug),
        collection.cards.map(({ bank, cardName }) => ({
            name: `${bankDisplayName(bank)} ${cardName}`,
            path: cardPath(region, bank, cardName),
        }))
    );

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
            <CardCollectionPage heading={heading} notes={notes} comparison={comparison} relatedLinks={relatedLinks} />
        </>
    );
}

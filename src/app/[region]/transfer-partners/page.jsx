import { regionAlternates, regionName, regionStaticParams } from '@/core/config/regions';
import { CARD_SUMMARIES } from '@/core/data/cardSummaries';
import { serializeJsonLd } from '@/core/utils/jsonLd';
import { collectionPath, transferPartnersPath } from '@/core/utils/slug';
import { getCollections } from '@/features/card-collections/collections';
import { collectionPage } from '@/features/top-cards/topCardsJsonLd';
import TransferPartnersPage from '@/features/transfer-partners/components/TransferPartnersPage';
import { buildTransferPartnersPage } from '@/features/transfer-partners/transferPartnersContent';
import { generateMetadata as generateMetadataHelper, commonMetadata } from '@/shared/components/seo';

export const dynamicParams = false;

export const generateStaticParams = regionStaticParams;

export async function generateMetadata({ params }) {
    const { region } = await params;
    const { title, description } = buildTransferPartnersPage(region);

    return generateMetadataHelper({
        title,
        description,
        path: transferPartnersPath(region),
        alternateLanguages: regionAlternates(transferPartnersPath, commonMetadata.baseUrl),
    });
}

export default async function TransferPartners({ params }) {
    const { region } = await params;
    const { heading, lead, airlines, hotels, banks, questions } = buildTransferPartnersPage(region);
    const relatedLinks = [
        ...getCollections(CARD_SUMMARIES[region]).map(({ slug, name }) => ({ name, url: collectionPath(region, slug) })),
        { name: `Top cards by spend category in ${regionName(region)}`, url: `/${region}/top-cards` },
        { name: 'How the points transfer calculator works', url: '/tools/points-transfer-calculator' },
    ];
    const jsonLd = collectionPage(
        heading,
        transferPartnersPath(region),
        banks.map(({ name, url }) => ({ name, path: url }))
    );

    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
            <TransferPartnersPage
                heading={heading}
                lead={lead}
                airlines={airlines}
                hotels={hotels}
                banks={banks}
                questions={questions}
                relatedLinks={relatedLinks}
            />
        </>
    );
}

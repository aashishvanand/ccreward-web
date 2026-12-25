import HomeClient from '../HomeClient';
import { getLandingBrowseData } from '@/features/landing/landingBrowseData';
import { getCardStats } from '@/core/utils/cardStats';
import { keywordsFor } from '@/shared/constants/seo';
import { initialHeroCards } from '@/features/landing/heroCards';
import cardImagesIN from '@/data/cardImages_in.json';
import cardImagesSG from '@/data/cardImages_sg.json';

// Computed once per region at module load; only three small objects reach the page.
const HERO_CARDS = {
    in: initialHeroCards(cardImagesIN, 'IN'),
    sg: initialHeroCards(cardImagesSG, 'SG'),
};

// Only allow valid region values
export const dynamicParams = false;

export async function generateStaticParams() {
    return [
        { region: 'in' },
        { region: 'sg' },
    ];
}

export async function generateMetadata({ params }) {
    const resolvedParams = await params;
    const { region } = resolvedParams;
    const countryName = region === 'sg' ? 'Singapore' : 'India';
    const { cards, banks } = getCardStats()[region.toUpperCase()];
    const cardCount = `${Math.floor(cards / 50) * 50}+`;
    const bankCount = `${Math.floor(banks / 5) * 5}+`;
    const examples = region === 'sg' ? 'DBS, OCBC, UOB, Citi, HSBC' : 'HDFC, ICICI, SBI, Axis, AMEX';

    const title = `Credit Card Reward Calculator ${countryName} - Compare ${cardCount} Cards`;
    const description = `Calculate reward points, cashback and miles on ${cardCount} credit cards from ${bankCount} banks in ${countryName}, including ${examples}. Find the best card for every merchant by MCC, with caps and exclusions applied.`;

    return {
        title,
        description,
        keywords: keywordsFor(region),
        alternates: {
            canonical: `https://ccreward.app/${region}`,
            languages: {
                'en-IN': 'https://ccreward.app/in',
                'en-SG': 'https://ccreward.app/sg',
            },
        },
        openGraph: {
            title,
            description,
            url: `https://ccreward.app/${region}`,
            type: 'website',
        },
        twitter: {
            card: 'summary_large_image',
            title,
            description,
        },
    };
}

export default async function RegionPage({ params }) {
    const { region } = await params;
    return (
        <HomeClient
            region={region}
            cardStats={getCardStats()}
            browse={getLandingBrowseData()}
            heroCards={HERO_CARDS[region] ?? HERO_CARDS.in}
        />
    );
}

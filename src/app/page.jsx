import { REGION_NAMES } from '@/core/config/regions';
import HomeClient from './HomeClient';
import { appsJsonLd } from '../shared/constants/jsonLd';
import { keywordsFor } from '../shared/constants/seo';
import { serializeJsonLd } from '@/core/utils/jsonLd';
import { getCardStats } from '@/core/utils/cardStats';
import { getLandingBrowseData } from '@/features/landing/landingBrowseData';

// Rounded down like the stats section on the page, so the copy never overstates
const { ALL } = getCardStats();
const CARDS = `${Math.floor(ALL.cards / 50) * 50}+`;
const BANKS = `${Math.floor(ALL.banks / 10) * 10}+`;

const TITLE = 'Credit Card Rewards Calculator & Best Card Finder | ccreward';
const DESCRIPTION = `Free credit card reward calculator: compare reward points, cashback and air miles on ${CARDS} cards from ${BANKS} banks including HDFC, ICICI, SBI, Axis, AMEX, DBS and UOB, and find the best card for every spend.`;
const SHORT_DESCRIPTION = `Compare rewards on ${CARDS} credit cards across ${BANKS} banks in ${REGION_NAMES} and find the best card for every spend.`;

export const metadata = {
  title: {
    absolute: TITLE,
  },
  description: DESCRIPTION,
  keywords: keywordsFor(),
  alternates: {
    canonical: 'https://ccreward.app',
  },
  openGraph: {
    title: TITLE,
    description: SHORT_DESCRIPTION,
    url: 'https://ccreward.app',
  },
  twitter: {
    title: TITLE,
    description: SHORT_DESCRIPTION,
  },
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(appsJsonLd) }}
      />
      <HomeClient cardStats={getCardStats()} browse={getLandingBrowseData()} />
    </>
  );
}

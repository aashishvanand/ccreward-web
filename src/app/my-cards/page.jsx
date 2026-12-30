import nextDynamic from 'next/dynamic';
import PerformanceWrapper from '@/shared/components/PerformanceWrapper';
import PhoneAppGate from '@/shared/components/layout/PhoneAppGate';

// Per-user (signed-in state, query parameters): rendered per request, never prerendered.
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'My Cards Portfolio',
  description: 'Manage your credit card portfolio and track your benefits, rewards, and spending across all your cards.',
  alternates: {
    canonical: 'https://ccreward.app/my-cards',
  },
  openGraph: {
    title: 'My Cards Portfolio | ccreward',
    description: 'Manage your credit card portfolio and track your benefits.',
    url: 'https://ccreward.app/my-cards',
  },
  twitter: {
    title: 'My Cards Portfolio | ccreward',
    description: 'Manage your credit card portfolio and track your benefits.',
  },
};

const MyCardsList = nextDynamic(() => import('@/features/cards/components/MyCardsPage'));

export default function MyCardsPage() {
  return (
    <PerformanceWrapper name="my_cards_page">
      <PhoneAppGate>
        <MyCardsList />
      </PhoneAppGate>
    </PerformanceWrapper>
  );
}

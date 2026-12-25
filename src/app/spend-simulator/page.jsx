import nextDynamic from 'next/dynamic';
import PerformanceWrapper from '@/shared/components/PerformanceWrapper';
import { CANDIDATE_CARDS } from '@/features/spend-simulator/candidateCards';

// Per-user (signed-in state): rendered per request, never prerendered.
export const dynamic = 'force-dynamic';

const title = 'Spend Simulator';
const description = 'Enter a month of spending by category and see which of your credit cards to use for each, and which cards could earn you more.';
const url = 'https://ccreward.app/spend-simulator';

export const metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { title: `${title} | ccreward`, description, url },
  twitter: { title: `${title} | ccreward`, description },
};

const SpendSimulator = nextDynamic(() => import('@/features/spend-simulator/components/SpendSimulator'));

export default function SpendSimulatorPage() {
  return (
    <PerformanceWrapper name="spend_simulator_page">
      <SpendSimulator candidates={CANDIDATE_CARDS} />
    </PerformanceWrapper>
  );
}

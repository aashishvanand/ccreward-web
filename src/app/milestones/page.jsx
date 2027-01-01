import nextDynamic from 'next/dynamic';
import PerformanceWrapper from '@/shared/components/PerformanceWrapper';
import PhoneAppGate from '@/shared/components/layout/PhoneAppGate';

// Per-user (signed-in state): rendered per request, never prerendered.
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Milestones',
  description: 'See the spend milestones on every card you have saved: how much to spend, by when, and what does not count.',
  alternates: {
    canonical: 'https://ccreward.app/milestones',
  },
  openGraph: {
    title: 'Milestones | ccreward',
    description: 'See the spend milestones on every card you have saved: how much to spend, by when, and what does not count.',
    url: 'https://ccreward.app/milestones',
  },
  twitter: {
    title: 'Milestones | ccreward',
    description: 'See the spend milestones on every card you have saved: how much to spend, by when, and what does not count.',
  },
};

const MilestonesPage = nextDynamic(() => import('@/features/milestones/components/MilestonesPage'));

export default function Milestones() {
  return (
    <PerformanceWrapper name="milestones_page">
      <PhoneAppGate>
        <MilestonesPage />
      </PhoneAppGate>
    </PerformanceWrapper>
  );
}

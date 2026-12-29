import nextDynamic from 'next/dynamic';
import PerformanceWrapper from '@/shared/components/PerformanceWrapper';

// Per-user (signed-in state): rendered per request, never prerendered.
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Connected Apps',
  description: 'See the apps connected to your ccreward account and disconnect any of them.',
  alternates: {
    canonical: 'https://ccreward.app/connected-apps',
  },
  openGraph: {
    title: 'Connected Apps | ccreward',
    description: 'See the apps connected to your ccreward account and disconnect any of them.',
    url: 'https://ccreward.app/connected-apps',
  },
  twitter: {
    title: 'Connected Apps | ccreward',
    description: 'See the apps connected to your ccreward account and disconnect any of them.',
  },
};

const ConnectedAppsPage = nextDynamic(() => import('@/features/connected-apps/components/ConnectedAppsPage'));

export default function ConnectedApps() {
  return (
    <PerformanceWrapper name="connected_apps_page">
      <ConnectedAppsPage />
    </PerformanceWrapper>
  );
}

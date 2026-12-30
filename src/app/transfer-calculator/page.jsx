import nextDynamic from 'next/dynamic';
import PerformanceWrapper from '@/shared/components/PerformanceWrapper';
import PhoneAppGate from '@/shared/components/layout/PhoneAppGate';

// Per-user (signed-in state, query parameters): rendered per request, never prerendered.
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Points Transfer Calculator',
  description: 'Calculate and compare credit card points transfer values across airline and hotel partner programs. Maximize the value of your reward points.',
  alternates: {
    canonical: 'https://ccreward.app/transfer-calculator',
  },
  openGraph: {
    title: 'Points Transfer Calculator | ccreward',
    description: 'Calculate and compare credit card points transfer values across partner programs.',
    url: 'https://ccreward.app/transfer-calculator',
  },
  twitter: {
    title: 'Points Transfer Calculator | ccreward',
    description: 'Calculate and compare credit card points transfer values across partner programs.',
  },
};

const TransferCalculator = nextDynamic(() => import('@/features/transfer-calculator/components/TransferCalculator'));

export default function TransferCalculatorPage() {
  return (
    <PerformanceWrapper name="transfer_calculator_page">
      <PhoneAppGate>
        <TransferCalculator />
      </PhoneAppGate>
    </PerformanceWrapper>
  );
}

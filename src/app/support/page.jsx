import SupportClient from './SupportClient';

const description = 'How to contact ccreward support about your account, a wrong reward calculation, a missing card, payments or connecting an AI app.';

export const metadata = {
  title: 'Support',
  description,
  alternates: {
    canonical: 'https://ccreward.app/support',
  },
  openGraph: {
    title: 'Support - ccreward',
    description,
    url: 'https://ccreward.app/support',
    type: 'website',
  },
};

export default function Support() {
  return <SupportClient />;
}

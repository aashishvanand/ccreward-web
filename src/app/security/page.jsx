import SecurityClient from './SecurityClient';

export const metadata = {
  title: 'Security and Data',
  description: 'What data ccreward holds and never sees, how it is protected, how AI apps connect through OAuth, and how to report a vulnerability.',
  alternates: {
    canonical: 'https://ccreward.app/security',
  },
  openGraph: {
    title: 'Security and Data - ccreward',
    description: 'How ccreward protects your data and how to report a vulnerability.',
    url: 'https://ccreward.app/security',
    type: 'website',
  },
};

export default function Security() {
  return <SecurityClient />;
}

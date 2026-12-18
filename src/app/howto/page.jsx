import HowToRegionRedirect from './HowToRegionRedirect';

export const metadata = {
  robots: 'noindex',
};

// /howto has no content of its own: send visitors to the guide for the
// region they picked (India when none is saved yet).
export default function HowToRedirect() {
  return <HowToRegionRedirect />;
}

import VerifyEmailClient from './VerifyEmailClient';

// Landing page for the verification link in ccreward-api's branded email
// (src/utils/authEmail.ts), replacing Firebase's default action page.
// ccreward.app/verify-email isn't an app link, so it opens in the browser on every device.
// Per-user (signed-in state, query parameters): rendered per request, never prerendered.
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Verify your email',
  robots: { index: false, follow: false },
};

export default function VerifyEmail() {
  return <VerifyEmailClient />;
}

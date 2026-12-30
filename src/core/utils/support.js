export const SUPPORT_EMAIL = 'support@ccreward.app';

/** A line the support team can find in the logs. Only a code, the time and the version: no email, token or server text. */
export const supportDetails = (code) => [
  `Code ${code}`,
  new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
  `Web ${process.env.NEXT_PUBLIC_APP_VERSION || ''}`.trim(),
].join(' · ');

/** An email to support with the details already in it. */
export const supportEmailUrl = (subject, details) =>
  `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`\n\n${details}`)}`;

import { SUPPORT_EMAIL, supportDetails } from './support';

const BLOCKED_FALLBACK = 'Sign-in was blocked. Please use a different email address.';

/**
 * The reason a Firebase blocking function (e.g. beforeUserCreated) refused a sign-in, or
 * null for any other error. The JS SDK reports it as auth/internal-error with the function's
 * response inside the message:
 *   Firebase: HTTP Cloud Function returned an error: {"error":{"message":"...","status":"..."}} (auth/internal-error).
 * The fallback wording matches the iOS app (AuthErrorMapper).
 */
export const blockedSignInMessage = (error) => {
  const text = error?.message || '';
  const isBlocked = error?.code === 'auth/blocking-function-error-response'
    || (error?.code === 'auth/internal-error' && /Cloud Function returned an error|BLOCKING_FUNCTION_ERROR_RESPONSE/i.test(text));
  if (!isBlocked) return null;

  // Match the one field rather than parse the JSON: the SDK cuts the text at " : "
  const quoted = text.match(/"message"\s*:\s*("(?:[^"\\]|\\.)*")/)?.[1];
  try {
    return (quoted && JSON.parse(quoted).trim()) || BLOCKED_FALLBACK;
  } catch {
    return BLOCKED_FALLBACK;
  }
};

const SESSION_ENDED_CODES = new Set([
  'auth/user-token-expired',
  'auth/invalid-user-token',
  'auth/user-disabled',
  'auth/user-not-found',
]);

/** Firebase can't renew this sign-in: the user has to sign in again. */
export const isSessionEndedError = (error) => SESSION_ENDED_CODES.has(error?.code);

const SIGN_IN_MESSAGES = {
  'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups for this site, then try again.',
  'auth/network-request-failed': "We couldn't reach the sign-in service. Check your connection and try again.",
  'auth/too-many-requests': 'Too many sign-in attempts. Please wait a few minutes and try again.',
  'auth/user-disabled': 'This account has been disabled. Email support@ccreward.app if you think this is a mistake.',
  'auth/user-mismatch': "That's a different account. Sign in with the account you're using now.",
  'auth/account-exists-with-different-credential':
    'You already have an account with this email. Sign in the way you did the first time.',
};

/**
 * What to tell the user when a sign-in fails: { message, severity, details }, or null when there
 * is nothing to say (a second click replaced the first window). Never Firebase's own text.
 * details: a line to copy for support, only when we don't know the cause.
 */
export const signInProblem = (error) => {
  const code = error?.code || '';
  if (code === 'auth/cancelled-popup-request') return null;
  if (code === 'auth/popup-closed-by-user') {
    return { message: "The sign-in window closed before you finished. Try again when you're ready.", severity: 'info' };
  }
  const known = blockedSignInMessage(error) || SIGN_IN_MESSAGES[code];
  if (known) return { message: known, severity: 'error' };

  // Only a Firebase code, never the message: that can hold more than the user should pass on
  const reference = /^auth\/[a-z-]+$/.test(code) ? code.slice(5) : 'unknown';
  return {
    message: `We couldn't sign you in. Please try again. If it keeps happening, email ${SUPPORT_EMAIL} with the code ${reference}.`,
    severity: 'error',
    details: supportDetails(reference),
  };
};

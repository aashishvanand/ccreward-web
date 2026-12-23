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

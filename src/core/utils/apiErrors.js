import { supportDetails } from './support';

/** Our own words for API failures, so the server's text (or a bare status code) is never shown. */

export const SECURITY_CHECK_MESSAGE =
    "We couldn't finish the security check. Turn off any blocker for challenges.cloudflare.com, then try again.";
export const SERVER_ERROR_MESSAGE = 'Something went wrong on our side. Please try again in a few minutes.';
export const NETWORK_ERROR_MESSAGE = "Couldn't reach ccreward. Check your connection and try again.";
export const CHOOSE_REGION_MESSAGE = 'Choose your country at the top of the page, then try again.';

/** A 403 because Turnstile or App Check didn't pass, after api.js already tried again once. */
export const isSecurityCheckCode = (code) => code === 'TURNSTILE_FAILED' || code === 'APP_CHECK_FAILED';

/** Details for a "Contact support" button when trying again may not help, or null. */
export const calculationSupport = (error) => {
    if (error?.isTimeout) return supportDetails('TIMEOUT');
    return isSecurityCheckCode(error?.code) ? supportDetails(error.code) : null;
};

/** What to show when a calculation fails. fallback: for a failure we have no better words for. */
export const calculationErrorMessage = (error, fallback) => {
    if (error?.isTimeout) {
        return 'This is taking longer than usual, so we stopped. Your details are still here, so you can try again.';
    }
    if (error?.isNetwork) return NETWORK_ERROR_MESSAGE;
    return error?.isFriendly ? error.message : fallback;
};

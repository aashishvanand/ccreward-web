import { SECURITY_CHECK_MESSAGE, isSecurityCheckCode } from '@/core/utils/apiErrors';

/**
 * What to tell the user when adding a card fails (Figma: Cards / Add card / Couldn't add).
 * Never the server's own text. A 403 gets support details, with a code and time the
 * support team can find in the logs.
 */
export const addCardErrorMessage = (error) => {
    // api.js rewords most failures and keeps only the status on the new error
    const status = error?.response?.status ?? error?.status;

    if (status === 403) {
        const code = error.response?.data?.code || error.code || 'FORBIDDEN';
        const when = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
        const reason = isSecurityCheckCode(code) ? SECURITY_CHECK_MESSAGE : "This account can't add cards right now.";
        return `${reason} If it keeps happening, email support@ccreward.app with the code ${code} and the time ${when}.`;
    }
    if (status === 401) {
        return 'Your sign-in has ended. Please sign in again, then add the card.';
    }
    if (status === 429) {
        return error.message || 'Too many requests right now. Please wait a minute and try again.';
    }
    if (error?.isNetwork || error?.isTimeout) {
        return "Couldn't reach ccreward. Check your connection and try again.";
    }
    return "Couldn't add this card. Please try again.";
};

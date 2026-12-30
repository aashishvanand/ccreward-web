import { supportDetails } from '@/core/utils/support';
import { SECURITY_CHECK_MESSAGE, isSecurityCheckCode } from '@/core/utils/apiErrors';

/**
 * What to tell the user when adding a card fails (Figma: Cards / Add card / Couldn't add).
 * Never the server's own text. support: a line for the support team, or null when it wouldn't help.
 */
export const addCardFailure = (error) => {
    const failure = (message, supportCode) => ({
        message,
        severity: 'error',
        support: supportCode ? supportDetails(supportCode) : null,
    });
    // api.js rewords most failures and keeps only the status on the new error
    const status = error?.response?.status ?? error?.status;

    if (status === 403) {
        const code = error.response?.data?.code || error.code || 'FORBIDDEN';
        return failure(isSecurityCheckCode(code) ? SECURITY_CHECK_MESSAGE : "This account can't add cards right now.", code);
    }
    if (status === 401) {
        return failure('Your sign-in has ended. Please sign in again, then add the card.');
    }
    if (status === 429) {
        return failure(error.message || 'Too many requests right now. Please wait a minute and try again.');
    }
    if (error?.isNetwork || error?.isTimeout) {
        return failure("Couldn't reach ccreward. Check your connection and try again.");
    }
    return failure("Couldn't add this card. Please try again.", status ? `HTTP_${status}` : 'UNKNOWN');
};

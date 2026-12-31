import { api } from './api';
import { notifyAppDisconnected } from '@/core/utils/events';
import { isTelegramBotGrant } from '@/core/utils/telegramBot';
import {
    NETWORK_ERROR_MESSAGE,
    SECURITY_CHECK_MESSAGE,
    SERVER_ERROR_MESSAGE,
    isSecurityCheckCode,
} from '@/core/utils/apiErrors';

const mcpError = (message, code, status) => Object.assign(new Error(message), { code, status });

// Every failure gets our own words: the pages show error.message as it is, so it must never be
// the server's text or "Request failed with status code N". notFound: what a 404 means for the call.
const handleMcpError = (error, notFound = "We couldn't find that. Reload the page and try again.") => {
    const status = error.response?.status;
    const body = error.response?.data;
    const code = body?.code || body?.error;

    if (status === 409 && code === 'MCP_CREDENTIALS_EXISTS') {
        throw mcpError('You already have an API key. Reload the page to see it.', code, status);
    }
    if (status === 404) {
        throw mcpError(notFound, 'MCP_CREDENTIALS_NOT_FOUND', status);
    }
    if (status === 401) {
        throw mcpError('Your sign-in has ended. Sign in again, then try again.', code, status);
    }
    if (status === 403 && code === 'MCP_ACCOUNT_TOO_NEW') {
        throw mcpError('Your account is too new for this. Please try again in a day.', code, status);
    }
    if (status === 403 && isSecurityCheckCode(code)) {
        throw mcpError(SECURITY_CHECK_MESSAGE, code, status);
    }
    if (status === 429) {
        throw mcpError('Too many requests. Please wait a few minutes and try again.', code, status);
    }
    if (error.isTimeout) {
        throw mcpError('The server took too long to answer. Please try again.');
    }
    if (error.isNetwork) {
        throw mcpError(NETWORK_ERROR_MESSAGE);
    }

    console.error('MCP API Error:', body || error.message);
    throw mcpError(SERVER_ERROR_MESSAGE, code, status);
};

/**
 * Generate an MCP API key (one-time). Returns the plaintext apiKey —
 * it is never retrievable again after this call.
 * POST /v4/mcp/api-key
 */
export const generateMcpCredentials = async () => {
    try {
        const response = await api.post('/v4/mcp/api-key');
        return response.data;
    } catch (error) {
        return handleMcpError(error);
    }
};

/**
 * Get MCP key status (existence, activity, expiry, credits) for the settings page.
 * A 404 means the account has never generated a key, so it's treated as { exists: false }
 * rather than an error.
 * GET /v4/mcp/api-key
 */
export const getMcpCredentialsStatus = async ({ onlyAsUid } = {}) => {
    try {
        const response = await api.get('/v4/mcp/api-key', { onlyAsUid });
        return response.data;
    } catch (error) {
        if (error.response?.status === 404) {
            return { exists: false };
        }
        return handleMcpError(error);
    }
};

/**
 * Reissue the API key. The old key is invalidated everywhere.
 * POST /v4/mcp/api-key/rotate
 */
export const rotateMcpCredentials = async () => {
    try {
        const response = await api.post('/v4/mcp/api-key/rotate');
        return response.data;
    } catch (error) {
        return handleMcpError(error, "You don't have an API key yet. Generate one first.");
    }
};

/**
 * Create a Razorpay order to buy MCP credits, for the account onlyAsUid.
 * POST /v4/payments/razorpay/order
 */
export const createMcpRazorpayOrder = async (pkg, { onlyAsUid } = {}) => {
    try {
        const response = await api.post('/v4/payments/razorpay/order', { package: pkg }, { onlyAsUid });
        return response.data;
    } catch (error) {
        return handleMcpError(error);
    }
};

/**
 * Create a Stripe Checkout session to buy MCP credits, in regions whose creditsCheckout is 'stripe'.
 * Returns { url } — redirect the browser to it to reach Stripe-hosted Checkout.
 * POST /v4/payments/stripe/checkout-session
 */
export const createMcpStripeCheckoutSession = async (pkg, region, { onlyAsUid } = {}) => {
    try {
        const response = await api.post('/v4/payments/stripe/checkout-session', { package: pkg, country: region.toLowerCase() }, { onlyAsUid });
        return response.data;
    } catch (error) {
        return handleMcpError(error);
    }
};

// The API's list can still include a grant for about a minute after it's revoked
const revokedGrantIds = new Set();

/**
 * OAuth clients (ChatGPT, Claude, VS Code, ...) the user approved on /authorize.
 * Returns { grants: [{ id, clientId, clientName, clientUri, redirectHosts, scope, createdAt, expiresAt }], cursor }.
 * A 503 (OAUTH_UNAVAILABLE) means OAuth isn't configured on this API deploy; it comes back as
 * { unavailable: true } so the page can hide the list instead of showing an error.
 * GET /v4/mcp/oauth/grants
 */
export const listMcpOAuthGrants = async (cursor) => {
    try {
        const response = await api.get('/v4/mcp/oauth/grants', { params: cursor ? { cursor } : undefined });
        const data = response.data;
        return { ...data, grants: (data.grants || []).filter((g) => !revokedGrantIds.has(g.id)) };
    } catch (error) {
        if (error.response?.status === 503) {
            return { grants: [], cursor: null, unavailable: true };
        }
        return handleMcpError(error);
    }
};

/**
 * Disconnect an OAuth client. Ends its access and refresh tokens; the API key is not affected.
 * DELETE /v4/mcp/oauth/grants/:id
 */
export const revokeMcpOAuthGrant = async (grantId) => {
    try {
        const response = await api.delete(`/v4/mcp/oauth/grants/${encodeURIComponent(grantId)}`);
        revokedGrantIds.add(grantId);
        notifyAppDisconnected(grantId);
        return response.data;
    } catch (error) {
        return handleMcpError(error, 'This app is already disconnected. Reload the page to update the list.');
    }
};

/**
 * The user's sign-ins through the Telegram bot: normally none or one.
 * Null when OAuth isn't configured on this API deploy.
 */
export const listTelegramBotGrants = async () => {
    const found = [];
    let cursor;
    do {
        const data = await listMcpOAuthGrants(cursor);
        if (data.unavailable) return null;
        found.push(...data.grants.filter(isTelegramBotGrant));
        cursor = data.cursor;
    } while (cursor);
    return found;
};

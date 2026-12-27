import { api } from './api';
import { notifyAppDisconnected } from '@/core/utils/events';
import { isTelegramBotGrant } from '@/core/utils/telegramBot';

// Handle API errors the same way api.js does, plus MCP-specific error codes.
const handleMcpError = (error) => {
    const body = error.response?.data;
    const code = body?.code || body?.error;

    if (error.response?.status === 409 && code === 'MCP_CREDENTIALS_EXISTS') {
        const err = new Error('MCP credentials already exist for this account.');
        err.code = 'MCP_CREDENTIALS_EXISTS';
        throw err;
    }

    if (error.response?.status === 404) {
        const err = new Error('No MCP credentials found. Generate credentials first.');
        err.code = 'MCP_CREDENTIALS_NOT_FOUND';
        throw err;
    }

    if (error.response?.status === 401) {
        const err = new Error('This key is invalid or was rotated.');
        err.code = 'MCP_INVALID_KEY';
        throw err;
    }

    if (!error.response && error.request) {
        throw new Error('Network error. Please check your internet connection.');
    }

    console.error('MCP API Error:', body || error.message);
    throw error;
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
export const getMcpCredentialsStatus = async () => {
    try {
        const response = await api.get('/v4/mcp/api-key');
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
        return handleMcpError(error);
    }
};

/**
 * Create a Razorpay order to buy MCP credits.
 * POST /v4/payments/razorpay/order
 */
export const createMcpRazorpayOrder = async (pkg) => {
    try {
        const response = await api.post('/v4/payments/razorpay/order', { package: pkg });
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
export const createMcpStripeCheckoutSession = async (pkg, region) => {
    try {
        const response = await api.post('/v4/payments/stripe/checkout-session', { package: pkg, country: region.toLowerCase() });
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
        return handleMcpError(error);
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

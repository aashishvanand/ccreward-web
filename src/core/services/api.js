import { getTurnstileToken } from './turnstile';
import { handleSuccessHeaders, handleLimitExceeded, applyServerLimits, getFeatureMeta, mapBackendFeatureName } from './usageLimitService';
import { formatResetTime } from '../utils/resetTime';
import { initAppCheck } from '@/firebase';
import { safeGetItem, safeSetItem } from '@/core/utils/storage';
import { notifySessionExpired } from '@/core/utils/events';
import { isSessionEndedError } from '@/core/utils/authErrors';
import {
    CHOOSE_REGION_MESSAGE,
    SECURITY_CHECK_MESSAGE,
    SERVER_ERROR_MESSAGE,
    isSecurityCheckCode,
} from '@/core/utils/apiErrors';

/**
 * Firebase App Check token (Turnstile-backed custom provider) for the API, so it can
 * tell the genuine site from scripts. The SDK caches and refreshes it. Never throws:
 * without a token the request goes out without the header and the server decides.
 * forceRefresh skips the SDK's cached token (used for the retry after a 403 APP_CHECK_FAILED).
 */
const getAppCheckHeaderToken = async (forceRefresh = false) => {
    try {
        const appCheck = await initAppCheck();
        if (!appCheck) return null;
        const { getToken } = await import('firebase/app-check');
        const { token } = await getToken(appCheck, forceRefresh);
        return token;
    } catch {
        return null;
    }
};

// Firebase auth is dynamically imported to reduce initial bundle size
let _authModule = null;
const getAuthModule = async () => {
    if (!_authModule) {
        _authModule = await import("firebase/auth");
    }
    return _authModule;
};

// Define the base URL for API calls
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

// Set cache duration to 24 hours
const CACHE_DURATION = 24 * 60 * 60 * 1000;

const TIMEOUT_MS = 10_000;
// Calculations can wait for a security check first, and the page offers Cancel meanwhile
const CALCULATION_TIMEOUT_MS = 15_000;
const MAX_RETRIES = 3;

/**
 * Firebase ID token for the signed-in user, or null when nobody is signed in
 * (public endpoints are called without an Authorization header). The SDK
 * caches and refreshes the token itself: getIdToken(user) returns the cached
 * token and only hits the network when it's about to expire.
 */
const getCurrentUser = async () => {
    const { getAuth } = await getAuthModule();
    return getAuth().currentUser;
};

// The usage shown is the signed-in account's: a late answer for another one says nothing about it
const isCurrentAccount = async (uid) => (await getCurrentUser())?.uid === uid;

/** Error carrying the parts of an HTTP response that the app reads. */
class ApiError extends Error {
    constructor(message, { response, code, isTimeout, isNetwork, cancelled } = {}) {
        super(message);
        this.name = 'ApiError';
        if (response) this.response = response;
        if (code) this.code = code;
        if (isTimeout) {
            this.isTimeout = true;
            this.code = 'ECONNABORTED';
        }
        if (isNetwork) {
            this.isNetwork = true;
            // axios set error.request on requests that never got a response;
            // handleApiError and mcpApi branch on it
            this.request = 'fetch';
        }
        if (cancelled) this.cancelled = true;
    }
}

// Our own code, for a sign-in Firebase says is over
const SESSION_ENDED = 'SESSION_ENDED';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Base + /v4-prefixed path + query string. Empty values are skipped (axios
// did the same for params).
const buildUrl = (url, params = {}) => {
    const path = url.startsWith('/v4/') ? url : `/v4${url}`;
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== '') {
            search.append(key, value);
        }
    }
    const qs = search.toString();
    return `${API_BASE_URL}${path}${qs ? `?${qs}` : ''}`;
};

/**
 * One HTTP request through fetch, replicating the old axios interceptors:
 * the region gate, the auth/App Check/Turnstile headers, the timeout (10s unless config.timeoutMs),
 * and the usage-limit bookkeeping on the response. signer.uid is set to the account it's signed as.
 */
const requestOnce = async (config, signer) => {
    const method = (config.method || 'get').toLowerCase();
    const isPost = method === 'post';

    // Add the country unless the caller passed one. Without a region, cancel the
    // request before spending a Turnstile token on it.
    const hasCountry = config.params?.country || (config.url || '').includes('country=');
    let params = config.params;
    if (!hasCountry) {
        const countryCode = getCountryCode();
        if (!countryCode) {
            console.warn('Skipping API request because region is not initialized:', config.url);
            throw new Error('Region not initialized');
        }
        params = { ...params, country: countryCode };
    }

    // ccreward-api checks App Check only on authenticated requests (authMiddleware, see
    // ccreward-api docs/architecture.md), so signed-out calls skip it: no Turnstile run or
    // /appCheckToken round trip before a public bank/card/MCC request on a cold start.
    // For authenticated calls, the ID token, App Check and Turnstile (POST only) are fetched
    // together; App Check and Turnstile never block: without them the request still goes out.
    const callerAuth = Boolean(config.headers?.Authorization);
    const user = callerAuth ? null : await getCurrentUser();
    // A request carrying one account's data is only ever signed as that account. The ID token
    // below comes from this same user, so a later account switch can't change the signer.
    if (config.onlyAsUid !== undefined && user?.uid !== config.onlyAsUid) {
        throw new ApiError('Request cancelled', { cancelled: true });
    }
    signer.uid = user?.uid;
    const authenticated = callerAuth || Boolean(user);
    const { getIdToken } = user ? await getAuthModule() : {};

    // One controller per request: the timeout aborts it, and an external
    // config.signal is bridged in so callers can cancel too. Armed before token
    // acquisition so a stalled /appCheckToken or Turnstile run can't hang the request.
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, config.timeoutMs ?? TIMEOUT_MS);
    if (config.signal) {
        if (config.signal.aborted) controller.abort();
        else config.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }

    // Stops only this request's wait: an in-flight SDK refresh keeps running in the
    // background (promises can't be cancelled) and its cached result serves the next call.
    const abortedWhileAcquiring = new Promise((_, reject) => {
        const onAbort = () => reject(timedOut
            ? new ApiError('Request timed out', { isTimeout: true })
            : new ApiError('Request cancelled', { cancelled: true }));
        if (controller.signal.aborted) onAbort();
        else controller.signal.addEventListener('abort', onAbort, { once: true });
    });
    abortedWhileAcquiring.catch(() => {}); // unobserved once the tokens win the race
    const tokensPromise = Promise.all([
        user ? getIdToken(user, Boolean(config._forceIdTokenRefresh)) : null,
        authenticated ? getAppCheckHeaderToken(Boolean(config._forceAppCheckRefresh)) : null,
        isPost ? getTurnstileToken().catch(() => null) : null,
    ]);
    tokensPromise.catch(() => {}); // unobserved if the abort wins the race

    let authToken, appCheckToken, turnstileToken;
    try {
        [authToken, appCheckToken, turnstileToken] = await Promise.race([tokensPromise, abortedWhileAcquiring]);
    } catch (error) {
        clearTimeout(timer);
        // App Check and Turnstile never reject, so anything else is Firebase renewing the sign-in
        if (error instanceof ApiError) throw error;
        if (isSessionEndedError(error)) {
            throw new ApiError('Session ended', { response: { status: 401, data: { code: SESSION_ENDED }, headers: {} } });
        }
        throw new ApiError('Could not renew the sign-in', { isNetwork: true });
    }

    const url = buildUrl(config.url, params);

    const headers = { Accept: 'application/json' };
    for (const [key, value] of Object.entries(config.headers || {})) {
        if (value !== undefined) headers[key] = value;
    }
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    if (appCheckToken) headers['X-Firebase-AppCheck'] = appCheckToken;
    if (turnstileToken) headers['X-Turnstile-Token'] = turnstileToken;

    const hasBody = config.data !== undefined && config.data !== null;
    if (hasBody) headers['Content-Type'] = 'application/json';

    // The timeout stays armed until the body has been read, so a server that
    // sends headers and then stalls mid-body still hits the timeout path.
    let response;
    let responseHeaders;
    let body = null;
    try {
        response = await fetch(url, {
            method: method.toUpperCase(),
            headers,
            body: hasBody ? JSON.stringify(config.data) : undefined,
            signal: controller.signal,
        });

        // Plain object of response headers: the usage-limit service reads them
        // with bracket access.
        responseHeaders = {};
        response.headers.forEach((value, key) => { responseHeaders[key] = value; });

        if (response.status !== 204) {
            const text = await response.text();
            if (text) {
                try { body = JSON.parse(text); } catch { body = text; }
            }
        }
    } catch (error) {
        if (controller.signal.aborted && !timedOut) {
            // cancelled by the caller, not by the timeout
            throw new ApiError('Request cancelled', { cancelled: true });
        }
        if (timedOut) {
            throw new ApiError('Request timed out', { isTimeout: true });
        }
        throw new ApiError('Network request failed', { isNetwork: true });
    } finally {
        clearTimeout(timer);
    }

    if (response.ok) {
        if (await isCurrentAccount(signer.uid)) handleSuccessHeaders(responseHeaders, config.url);
        return { data: body, headers: responseHeaders, status: response.status };
    }

    throw new ApiError(`Request failed with status code ${response.status}`, {
        response: { status: response.status, data: body, headers: responseHeaders },
    });
};

// Idempotent methods only. A POST that timed out may already have reached the
// API, so retrying it could add a card twice, double-send feedback or create a
// second payment order. (The one-shot retry for a rejected Turnstile token
// below is unaffected: that request was rejected by the server, never
// processed.)
const RETRYABLE_METHODS = new Set(['get', 'head', 'options', 'put', 'delete']);

/**
 * The request entry point: a rejected Turnstile token gets one deliberate
 * retry with a fresh one, network errors and timeouts are retried for
 * idempotent methods with exponential backoff, and 429 FEATURE_LIMIT_EXCEEDED
 * feeds the usage-limit service.
 */
const request = async (config) => {
    const method = (config.method || 'get').toLowerCase();

    for (let attempt = 0; ; attempt++) {
        const signer = {};
        try {
            return await requestOnce(config, signer);
        } catch (error) {
            if (error.cancelled) throw error;

            // The account can change before a retry: it must not send one account's data as another
            if (signer.uid && config.onlyAsUid === undefined) config = { ...config, onlyAsUid: signer.uid };

            // The forced App Check refresh is for the first attempt after an APP_CHECK_FAILED
            // only; network/timeout retries reuse the token the SDK has now cached.
            if (config._forceAppCheckRefresh) config = { ...config, _forceAppCheckRefresh: false };

            // A rejected Turnstile token (expired or already used): retry once.
            // requestOnce fetches a fresh token for the repeat.
            const errorCode = error.response?.data?.code;
            if (error.response?.status === 403 && errorCode === 'TURNSTILE_FAILED'
                && !config._turnstileRetried) {
                return request({ ...config, _turnstileRetried: true });
            }

            // App Check rejected (usually no token: Turnstile or /appCheckToken failed on a
            // cold start, so the first signed-in call went out without the header). Retry once
            // with a freshly minted token; the server rejected it before doing any work.
            if (error.response?.status === 403 && errorCode === 'APP_CHECK_FAILED'
                && !config._appCheckRetried) {
                return request({ ...config, _appCheckRetried: true, _forceAppCheckRefresh: true });
            }

            // The server refused the ID token before doing any work: renew it once. Refused again,
            // or not renewable, means the sign-in is over.
            if (error.response?.status === 401 && errorCode === 'INVALID_TOKEN' && !config._sessionRetried) {
                return request({ ...config, _sessionRetried: true, _forceIdTokenRefresh: true });
            }
            if (error.response?.status === 401 && (errorCode === 'INVALID_TOKEN' || errorCode === SESSION_ENDED)) {
                notifySessionExpired(signer.uid);
            }

            if (error.response?.status === 429) {
                const code = error.response.data?.code || error.response.data?.error;
                if (code === 'FEATURE_LIMIT_EXCEEDED' && await isCurrentAccount(signer.uid)) {
                    handleLimitExceeded(error.response.headers, error.response.data, config.url);
                }
            }

            const canRetry = attempt < MAX_RETRIES
                && RETRYABLE_METHODS.has(method)
                && (!error.response && (error.isNetwork || error.isTimeout));
            if (!canRetry) throw error;

            await sleep(1000 * 2 ** attempt); // ~1s, 2s, 4s
        }
    }
};

// axios-shaped facade so mcpApi.js keeps working unchanged.
export const api = {
    request: (config) => request(config),
    get: (url, config = {}) => request({ ...config, method: 'get', url }),
    post: (url, data, config = {}) => request({ ...config, method: 'post', url, data }),
    patch: (url, data, config = {}) => request({ ...config, method: 'patch', url, data }),
    delete: (url, config = {}) => request({ ...config, method: 'delete', url, data: config.data }),
};

// An error with our own words. It keeps what kind of failure it was (status, isNetwork,
// isTimeout) but not the response, so the server's text is never shown by mistake.
const friendlyError = (message, error = {}) => Object.assign(new Error(message), {
    isFriendly: true,
    status: error.response?.status,
    code: error.response?.data?.code,
    isNetwork: Boolean(error.isNetwork),
    isTimeout: Boolean(error.isTimeout),
});

// Handle API errors
const handleApiError = (error) => {
    console.error("API Error:", error.response ? error.response.data : error.message);

    if (error.code === 'ECONNABORTED') {
        throw friendlyError("Request timed out. Please check your internet connection and try again.", error);
    }

    // Currency-specific errors from v4 API
    if (error.response && error.response.status === 400) {
        const body = error.response.data;
        const code = body?.code || body?.error;
        if (code === 'UNSUPPORTED_CURRENCY') {
            throw friendlyError("Unsupported currency. Please select a valid currency and try again.", error);
        }
    }

    if (error.response && error.response.status === 503) {
        const body = error.response.data;
        const code = body?.code || body?.error;
        if (code === 'EXCHANGE_RATES_UNAVAILABLE') {
            throw friendlyError("Exchange rates are temporarily unavailable. Please try again later or use your local currency.", error);
        }
    }

    if (error.response && error.response.status === 429) {
        const body = error.response.data;
        // A feature's daily free limit (featureLimiter in ccreward-api): match the code, not
        // the wording, and show the server's reset time in the visitor's own time zone
        if ((body?.code || body?.error) === 'FEATURE_LIMIT_EXCEEDED') {
            const feature = mapBackendFeatureName(body.feature);
            const unit = feature ? getFeatureMeta(feature).unitName : 'uses';
            const resetText = formatResetTime(body.resetAt);
            const limitError = friendlyError(
                `You've used today's free ${unit}.`
                + (resetText ? ` They reset at ${resetText}.` : '')
                + ' Get the ccreward app or Premium for more.',
                error
            );
            limitError.limitReached = { feature, resetAt: body.resetAt || null, upgrade: Boolean(body.upgrade) };
            throw limitError;
        }
        const limit = body?.limit;
        const period = body?.period;
        if (limit && period) {
            throw friendlyError(`Too many requests. Limited to ${limit} per ${period}.`, error);
        }
        throw friendlyError("Too many requests right now. Please wait a minute and try again.", error);
    }

    if (error.response && error.response.status === 401) {
        throw friendlyError("Please sign in first, then try again.", error);
    }

    if (error.response?.status === 403 && isSecurityCheckCode(error.response.data?.code)) {
        throw friendlyError(SECURITY_CHECK_MESSAGE, error);
    }

    if (error.response?.status >= 500) {
        throw friendlyError(SERVER_ERROR_MESSAGE, error);
    }

    if (!error.response && error.request) {
        throw friendlyError("Network error. Please check your internet connection.", error);
    }

    throw error;
};

// Helper function to get data from cache
const getFromCache = (key) => {
    const cached = safeGetItem(key);
    if (cached) {
        try {
            const { data, timestamp } = JSON.parse(cached);
            if (Date.now() - timestamp < CACHE_DURATION) {
                return data;
            }
        } catch (e) {
            // If cache is corrupted, ignore it
            return null;
        }
    }
    return null;
};

// Helper function to set data to cache. Never throws: a full or blocked
// storage quota must not fail a request that already succeeded.
const setToCache = (key, data) => {
    safeSetItem(key, JSON.stringify({ data, timestamp: Date.now() }));
};

// Helper function to check if region is initialized
const isRegionInitialized = () => {
    return !!safeGetItem('app-region');
};

// Enhanced getCountryCode that waits for region to be initialized
const getCountryCode = () => {
    if (typeof window === 'undefined') {
        return null; // Return null during SSR
    }

    const region = safeGetItem('app-region');
    if (!region) {
        console.warn('Region not initialized');
        return null; // Return null if region not initialized
    }

    return region.toLowerCase();
};

// Requests in progress, by cache key (see fetchWithCache)
const inFlight = new Map();

// Generic fetch with cache helper
const fetchWithCache = async (key, apiCall) => {
    // Check if region is initialized
    if (!isRegionInitialized()) {
        console.warn(`Cannot fetch ${key}: Region not initialized`);
        return [];
    }

    const cachedData = getFromCache(key);
    if (cachedData) {
        return cachedData;
    }

    // Components that mount together (calculator, landing) ask for the same key at once:
    // share one request per key instead of sending duplicates.
    if (inFlight.has(key)) return inFlight.get(key);
    const request = (async () => {
        try {
            const data = await apiCall();
            setToCache(key, data);
            return data;
        } catch (error) {
            if (error.message === 'Region not initialized') {
                return [];
            }
            return handleApiError(error);
        }
    })().finally(() => inFlight.delete(key));
    inFlight.set(key, request);
    return request;
};

// Helper function for making authenticated requests
const authenticatedRequest = async (method, url, data = null) => {
    try {
        const config = { method, url };
        if (data) {
            config.data = data;
        }
        const response = await request(config);
        return response.data;
    } catch (error) {
        return handleApiError(error);
    }
};

// Fetch banks with region initialization check
export const fetchBanks = async () => {
    const region = getCountryCode();
    if (!region) return []; // Early exit if no region

    const cacheKey = `bankImages_${region}`;

    return fetchWithCache(cacheKey, async () => {
        // Explicitly include region in request
        const response = await api.get('/bank', { params: { country: region } });
        return response.data;
    });
};

// Fetch cards for a specific bank
export const fetchCards = async (bank) => {
    const region = getCountryCode();
    if (!region) return [];

    const cacheKey = `cards_${region}_${bank}`;

    return fetchWithCache(cacheKey, async () => {
        const response = await api.get('/card', { params: { bank, country: region } });
        return response.data;
    });
};

// Abort controller for MCC requests — a new search cancels the previous one
let mccAbortController = null;

// Fetch MCC (Merchant Category Code) data.
// Returns null when a newer search replaced this one: callers ignore it. A caller with its own
// signal neither replaces a search nor is replaced. Throws on failure, with a message fit to
// show, so an error or a used-up limit doesn't look like "no results".
export const fetchMCC = async (search, signal) => {
    // Check if region is initialized
    if (!isRegionInitialized()) {
        console.warn('Cannot fetch MCC: Region not initialized');
        return [];
    }

    if (!signal) {
        mccAbortController?.abort();
        mccAbortController = new AbortController();
        signal = mccAbortController.signal;
    }

    try {
        const response = await request({
            method: 'get',
            url: '/mcc',
            params: { search },
            signal,
        });
        return response.data;
    } catch (error) {
        if (error.cancelled) return null;

        if (error.message === 'Region not initialized') {
            return [];
        }

        try {
            return handleApiError(error);
        } catch (shown) {
            // Callers keep a signed-out 401 quiet or ask to sign in first, so whoever reads
            // this message is signed in: "Please sign in first" would be wrong
            throw shown instanceof ApiError || shown.status === 401
                ? friendlyError("Couldn't search merchants. Please try again.", error)
                : shown;
        }
    }
};

// Abort controller for card questions requests
let cardQuestionsAbortController = null;

// Fetch card questions for a specific bank and card
export const fetchCardQuestions = async (bank, card) => {
    const region = getCountryCode();
    if (!region) return [];

    // Some cards have the same name in two countries (AMEX Gold), with different questions
    const cacheKey = `questions_${region}_${bank}_${card}`;

    // Cancel any in-flight request first, even for a cache hit: a late answer for the
    // previous card must not replace this one's questions
    if (cardQuestionsAbortController) {
        cardQuestionsAbortController.abort();
    }

    const cachedData = getFromCache(cacheKey);
    if (cachedData) {
        return cachedData;
    }

    cardQuestionsAbortController = new AbortController();

    try {
        const response = await request({
            method: 'get',
            url: '/cardQuestions',
            params: { bank, card, country: region },
            signal: cardQuestionsAbortController.signal,
        });
        setToCache(cacheKey, response.data);
        return response.data;
    } catch (error) {
        if (error.cancelled) {
            return null;
        }
        if (error.message === 'Region not initialized') {
            return [];
        }
        return handleApiError(error);
    }
};

// Calculate rewards based on provided data
// Returns null when the caller cancelled it.
export const calculateRewards = async (data, signal) => {
    // Check if region is initialized
    if (!isRegionInitialized()) {
        console.warn('Cannot calculate rewards: Region not initialized');
        throw friendlyError(CHOOSE_REGION_MESSAGE);
    }

    try {
        const response = await api.post('/calculateRewards', data, { signal, timeoutMs: CALCULATION_TIMEOUT_MS });
        return response.data;
    } catch (error) {
        if (error.cancelled) return null;
        // If error is about region not being initialized, throw specific error
        if (error.message === 'Region not initialized') {
            throw friendlyError(CHOOSE_REGION_MESSAGE);
        }
        return handleApiError(error);
    }
};

// Fetch questions for best card calculation
export const fetchBestCardQuestions = async (cards) => {
    // Check if region is initialized
    if (!isRegionInitialized()) {
        console.warn('Cannot fetch best card questions: Region not initialized');
        return [];
    }

    try {
        const response = await authenticatedRequest('post', '/bestCardQuestions', { cards });
        return response;
    } catch (error) {
        // If error is about region not being initialized, return empty array
        if (error.message === 'Region not initialized') {
            return [];
        }
        return handleApiError(error);
    }
};

// Calculate the best card based on provided data
// Returns null when the caller cancelled it.
export const calculateBestCard = async (data, signal) => {
    // Check if region is initialized
    if (!isRegionInitialized()) {
        console.warn('Cannot calculate best card: Region not initialized');
        throw friendlyError(CHOOSE_REGION_MESSAGE);
    }

    try {
        const response = await api.post('/calculateBestCard', data, { signal, timeoutMs: CALCULATION_TIMEOUT_MS });
        return response.data;
    } catch (error) {
        if (error.cancelled) return null;
        // If error is about region not being initialized, throw specific error
        if (error.message === 'Region not initialized') {
            throw friendlyError(CHOOSE_REGION_MESSAGE);
        }
        return handleApiError(error);
    }
};

// Calculate transfer partners based on provided data
// Returns null when the caller cancelled it.
export const calculateTransferPartners = async (data, signal) => {
    // Check if region is initialized
    if (!isRegionInitialized()) {
        console.warn('Cannot calculate transfer partners: Region not initialized');
        throw friendlyError(CHOOSE_REGION_MESSAGE);
    }

    try {
        const response = await api.post('/v4/transfer', data, { signal, timeoutMs: CALCULATION_TIMEOUT_MS });
        return response.data;
    } catch (error) {
        if (error.cancelled) return null;
        // If error is about region not being initialized, throw specific error
        if (error.message === 'Region not initialized') {
            throw friendlyError(CHOOSE_REGION_MESSAGE);
        }
        return handleApiError(error);
    }
};

// Fetch every transfer program (airlines, hotels, other) for the "who transfers to" picker
export const fetchTransferPrograms = async () => {
    const region = getCountryCode();
    if (!region) return [];

    return fetchWithCache(`transferPrograms_${region}`, async () => {
        const response = await api.get('/transfer/partners');
        return response.data.programs;
    });
};

// Find every card and points balance that can transfer to a target program. country: the region on
// screen, so the search can't follow a region picked in another tab.
export const findTransferRoutes = async (data, country) => {
    try {
        const response = await api.post('/v4/transfer/routes', data, { params: { country } });
        return response.data;
    } catch (error) {
        return handleApiError(error);
    }
};

// Fetch Card Details
export const fetchCardDetails = async (bank, card, country) => {
    // Check if region is initialized (an explicit country is enough)
    if (!country && !isRegionInitialized()) {
        console.warn('Cannot fetch card details: Region not initialized');
        return null;
    }

    const region = country || getCountryCode();
    if (!region) return null;

    const encodedCard = encodeURIComponent(card);
    const cacheKey = `card_detail_${bank}_${encodedCard}_${region}`;

    return fetchWithCache(cacheKey, async () => {
        const response = await api.get('/v4/card/detail', { params: { bank, card, country: region } });
        return response.data;
    });
};

// Fetch Card Goals
export const fetchCardGoals = async (bank, card, country) => {
    // Check if region is initialized
    if (!isRegionInitialized()) {
        console.warn('Cannot fetch card goals: Region not initialized');
        return null;
    }

    const region = country || getCountryCode();
    if (!region) return null;

    const encodedCard = encodeURIComponent(card);
    const cacheKey = `card_goals_${bank}_${encodedCard}_${region}`;

    return fetchWithCache(cacheKey, async () => {
        const response = await api.get('/v4/goals', { params: { bank, card, country: region } });
        return response.data;
    });
};

// The most cards POST /v4/goals takes at once
const GOALS_BATCH_SIZE = 50;

// Fetch the goals of many cards at once. Returns one entry per card, in the same order:
// { goals, error, failed }. error is set for a card the API doesn't know, failed for a card whose
// batch didn't load; the others still load. Throws only when no batch loaded.
// Returns null when the caller cancelled it, or when uid (whose cards these are) isn't the
// account that is signed in any more.
export const fetchGoalsForCards = async (cards, country, { uid, signal } = {}) => {
    const keyOf = ({ bank, cardName }) => `${bank}|${cardName}`;
    const byCard = new Map();
    const failed = new Set();
    let firstError = null;
    let anyLoaded = false;
    // One at a time: Turnstile tokens are handed out in turn, and waiting for one counts
    // towards the request's timeout
    for (let i = 0; i < cards.length; i += GOALS_BATCH_SIZE) {
        const batch = cards.slice(i, i + GOALS_BATCH_SIZE).map(({ bank, cardName }) => ({ bank, cardName }));
        try {
            const { data } = await api.post('/v4/goals', { cards: batch, country }, { params: { country }, signal, onlyAsUid: uid });
            // An empty or odd answer is a failure, not cards that couldn't be found
            if (!Array.isArray(data)) throw new ApiError('Unexpected goals response');
            data.forEach((entry) => entry && byCard.set(keyOf(entry), entry));
            anyLoaded = true;
        } catch (error) {
            if (error.cancelled) return null;
            firstError ??= error;
            batch.forEach((card) => failed.add(keyOf(card)));
        }
    }
    if (firstError && !anyLoaded) {
        try {
            return handleApiError(firstError);
        } catch (shown) {
            throw shown instanceof ApiError
                ? friendlyError("Couldn't load your milestones. Please try again.", firstError)
                : shown;
        }
    }
    return cards.map((card) => {
        const entry = byCard.get(keyOf(card));
        if (!entry && failed.has(keyOf(card))) return { goals: [], error: null, failed: true };
        return { goals: entry?.goals ?? [], error: entry ? entry.error ?? null : 'Missing', failed: false };
    });
};

// Search cards by name in one country (signed in only): [{ bank, card }], best match first.
// Returns null when the caller cancelled it.
export const searchCards = async (query, country, signal) => {
    try {
        const response = await request({
            method: 'get',
            url: '/v4/card/search',
            params: { q: query, country },
            signal,
        });
        return response.data.results ?? [];
    } catch (error) {
        if (error.cancelled) return null;
        try {
            return handleApiError(error);
        } catch (shown) {
            throw shown instanceof ApiError
                ? friendlyError("Couldn't search cards. Please try again.", error)
                : shown;
        }
    }
};

// ─── User Cards (v4) ────────────────────────────────────────────────
// All /v4/user/cards endpoints require Firebase JWT (set by the request core).
// Only the authenticated user can access their own cards. The country a card belongs to is also
// sent as ?country=, so the query can't follow a region picked in another tab.

// This account's daily limits and what's left of them today, from the server
// (GET /v4/config/limits?usage=1, signed in only).
// Stored as the last-known values the limit UI reads; failures keep the old values.
let serverLimitsPromise = null;
export const refreshServerLimits = ({ force = false } = {}) => {
    if (serverLimitsPromise && !force) return serverLimitsPromise;
    const askedAt = Date.now();
    const thisRequest = request({ method: 'get', url: '/config/limits', params: { usage: 1 } })
        .then(({ data, headers }) => {
            // An older request finishing late must not overwrite a newer account's limits
            if (serverLimitsPromise === thisRequest) {
                applyServerLimits(data, headers?.['x-feature-reset'], askedAt);
            }
            return data;
        })
        .catch((error) => {
            if (serverLimitsPromise === thisRequest) serverLimitsPromise = null;
            console.warn('Could not load limits:', error?.message);
            return null;
        });
    serverLimitsPromise = thisRequest;
    return thisRequest;
};

/** Forget the fetched limits (sign-out): a request still in flight then stores nothing. */
export const clearServerLimitsCache = () => {
    serverLimitsPromise = null;
};

// This account's Premium subscription (GET /v4/subscription/status, signed in only):
// { is_premium, status, platform, product_id, expires_at, auto_renew, ... }, times in seconds.
export const fetchSubscriptionStatus = async (uid) => {
    const { data } = await request({ method: 'get', url: '/subscription/status', onlyAsUid: uid });
    return data;
};

// MCP credit packs and prices for a country, from the server (GET /v4/payments/packages).
// Returns { currency, packages: [{ id, credits, amountMinor }] } or null on failure.
export const fetchCreditPackages = async (country) => {
    try {
        const { data } = await request({ method: 'get', url: '/payments/packages', params: { country } });
        return data && Array.isArray(data.packages) ? data : null;
    } catch (error) {
        console.warn('Could not load credit packs:', error?.message);
        return null;
    }
};

/**
 * Add a card to the user's portfolio.
 * POST /v4/user/cards
 */
export const addUserCard = async (cardData, { onlyAsUid } = {}) => {
    try {
        const response = await api.post('/v4/user/cards', cardData, { params: { country: cardData.country }, onlyAsUid });
        return response.data;
    } catch (error) {
        return handleApiError(error);
    }
};

/**
 * Change some details of a saved card, matched on bank + cardName + country.
 * PATCH /v4/user/cards?partial=1: a detail left out keeps its saved value and null clears it.
 * Without partial=1 the API clears everything left out. A card that isn't saved any more is a
 * 404 CARD_NOT_FOUND.
 */
export const updateUserCard = async (cardData) => {
    try {
        const response = await api.patch('/v4/user/cards', cardData, {
            params: { country: cardData.country, partial: 1 },
        });
        return response.data;
    } catch (error) {
        return handleApiError(error);
    }
};

/**
 * Remove a card from the user's portfolio.
 * DELETE /v4/user/cards
 */
export const deleteUserCard = async ({ bank, cardName, country }) => {
    try {
        const response = await api.delete('/v4/user/cards', {
            data: { bank, cardName, country },
            params: { country },
        });
        return response.data;
    } catch (error) {
        return handleApiError(error);
    }
};

/**
 * Get all cards for the authenticated user.
 * GET /v4/user/cards?country= — pass the region on screen; without one the request
 * core uses the saved region.
 * Returns a flat array (unwrapped from the `{ cards, count }` envelope), with
 * a synthesized `id` (`${bank}_${cardName}`) added to each card so existing
 * UI code that keyed off Firestore's document-key `id` keeps working.
 */
export const getUserCards = async (country) => {
    try {
        const response = await api.get('/v4/user/cards', { params: { country } });
        const cards = response.data?.cards ?? [];
        return cards.map((card) => ({ ...card, id: `${card.bank}_${card.cardName}` }));
    } catch (error) {
        return handleApiError(error);
    }
};

// Submit feedback (POST /v4/feedback): calculation votes and reports, missing
// cards and merchants/MCCs, and general app feedback. Only the fields the
// feedback schema accepts are copied through, and empty values are dropped.
const FEEDBACK_FIELDS = [
    'vote', 'userFeedback', 'calculationId', 'calculationPayload',
    'merchantName', 'mccCode', 'country', 'bin', 'bank', 'cardName', 'network', 'feedback',
];

export const submitFeedback = async (payload = {}) => {
    const body = { type: payload.type || 'calculator_feedback' };
    for (const key of FEEDBACK_FIELDS) {
        if (payload[key] !== undefined && payload[key] !== null && payload[key] !== '') {
            body[key] = payload[key];
        }
    }

    try {
        const response = await api.post('/v4/feedback', body);
        return response.data;
    } catch (error) {
        return handleApiError(error);
    }
};

// General feedback about the app (same type the iOS/Android apps send). Requires sign-in.
export const APP_FEEDBACK_MAX_LENGTH = 5000;

export const submitAppFeedback = async (feedback) => {
    try {
        const response = await api.post('/v4/feedback', { type: 'app_feedback', feedback });
        return response.data;
    } catch (error) {
        return handleApiError(error);
    }
};

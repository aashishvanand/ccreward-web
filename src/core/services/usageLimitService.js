/**
 * Usage Limit Service
 *
 * Client-side tracking of per-feature daily usage.
 * The server's own count wins, so uses in the app or on another computer show here too:
 * GET /v4/config/limits?usage=1 after sign-in, and X-Feature-Remaining on each limited call.
 * Without that header, each successful call counts as one use.
 * Storage: localStorage with date-keyed counters (UTC day, as the server counts) so a new
 * day starts at 0 automatically.
 * Limit and reset time come from the server, never from this code: GET /v4/config/limits?usage=1
 * after sign-in, the X-Feature-Limit / X-Feature-Reset headers on each limited call, and
 * the 429 body. The last values the server sent are kept as the fallback; until one is
 * known the limit is null and the UI shows no number.
 *
 * API interceptor calls:
 *   handleSuccessHeaders(headers, url)       — on every 2xx response
 *   handleLimitExceeded(headers, body, url)  — on 429 FEATURE_LIMIT_EXCEEDED
 */

// ─── Feature definitions ───────────────────────────────────────────────────────

export const RateLimitedFeature = Object.freeze({
  CALCULATOR: 'calculator',
  BEST_CARD: 'bestCard',
  TRANSFERS: 'transfers',
});

// unitName: what one use is called in copy ("{left} of {limit} calculations left today")
const FEATURE_META = {
  [RateLimitedFeature.CALCULATOR]: { displayName: 'Calculator', iconName: 'Calculate', unitName: 'calculations' },
  [RateLimitedFeature.BEST_CARD]: { displayName: 'Best Card', iconName: 'Compare', unitName: 'Best Card searches' },
  [RateLimitedFeature.TRANSFERS]: { displayName: 'Transfers', iconName: 'SwapHoriz', unitName: 'transfer searches' },
};

// ccreward-api feature names (src/config/limits.ts FEATURE_LIMITS) for each web feature
const BACKEND_FEATURE = {
  [RateLimitedFeature.CALCULATOR]: 'calculateRewards',
  [RateLimitedFeature.BEST_CARD]: 'calculateBestCard',
  [RateLimitedFeature.TRANSFERS]: 'transfer',
};

// The API paths each feature's limit counts (path without the /v4 prefix or query)
const FEATURE_PATHS = {
  '/calculateRewards': RateLimitedFeature.CALCULATOR,
  '/calculateBestCard': RateLimitedFeature.BEST_CARD,
  '/transfer': RateLimitedFeature.TRANSFERS,
  '/transfer/routes': RateLimitedFeature.TRANSFERS,
};

// ─── Storage helpers ───────────────────────────────────────────────────────────

const todayStr = () => new Date().toISOString().slice(0, 10);

const USED_KEY = (feature) => `feature_used_${feature}_${todayStr()}`;
const LIMIT_KEY = (feature) => `feature_limit_${feature}`;
const RESET_KEY = (feature) => `feature_reset_${feature}`;
const UPGRADE_KEY = 'feature_upgrade_available';

// Even `typeof localStorage` throws when site data is blocked, so every access sits in a try
// Values that couldn't be stored, kept until the page closes
const memory = new Map();

const ls = {
  get(key, fallback = null) {
    if (memory.has(key)) return memory.get(key);
    try {
      const v = localStorage.getItem(key);
      return v !== null ? JSON.parse(v) : fallback;
    } catch { return fallback; }
  },
  set(key, val) {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(key, JSON.stringify(val));
      memory.delete(key);
    } catch {
      memory.set(key, val);
    }
  },
  remove(key) {
    memory.delete(key);
    try { localStorage.removeItem(key); } catch {}
  },
  keys() {
    try {
      return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
    } catch { return []; }
  },
};

// Remove stale feature_used_ keys from previous days
const cleanupOldUsageKeys = () => {
  const today = todayStr();
  ls.keys().forEach((key) => {
    if (key?.startsWith('feature_used_') && !key.endsWith(`_${today}`)) {
      ls.remove(key);
    }
  });
};

if (typeof window !== 'undefined') {
  cleanupOldUsageKeys();
}

// ─── Event bus ────────────────────────────────────────────────────────────────

const _listeners = new Set();

const notify = () => {
  _listeners.forEach((fn) => {
    try { fn(); } catch { /* ignore */ }
  });
};

export const subscribe = (listener) => {
  _listeners.add(listener);
  return () => _listeners.delete(listener);
};

// ─── Core operations ──────────────────────────────────────────────────────────

export const increment = (feature) => {
  const current = ls.get(USED_KEY(feature), 0);
  ls.set(USED_KEY(feature), current + 1);
  notify();
};

/**
 * Take the server's count of what's left. It only ever raises today's count: answers can arrive
 * out of order, and the server's quick count can be a use behind. The exception is "used up"
 * recorded without a known limit, which isn't a real count.
 */
const setRemaining = (feature, remaining) => {
  const limit = dailyLimit(feature);
  if (limit === null || !Number.isFinite(remaining) || remaining < 0) return false;
  const current = getUsed(feature);
  const used = Math.max(0, limit - remaining);
  ls.set(USED_KEY(feature), current >= Number.MAX_SAFE_INTEGER ? used : Math.max(current, used));
  notify();
  return true;
};

export const setLimit = (feature, limit) => {
  if (!Number.isFinite(limit) || limit < 0) return;
  ls.set(LIMIT_KEY(feature), limit);
  notify();
};

const setResetAt = (feature, resetAt) => {
  if (!resetAt || Number.isNaN(Date.parse(resetAt))) return;
  ls.set(RESET_KEY(feature), resetAt);
};

// When the server last refused each feature, so a count asked for before that can't undo it. Keyed
// by day like the counts: yesterday's refusal says nothing about today.
const refusedAt = new Map();

export const exhaust = (feature) => {
  refusedAt.set(USED_KEY(feature), Date.now());
  const limit = dailyLimit(feature);
  // Without a known limit, record "used up" as a count no limit can exceed
  ls.set(USED_KEY(feature), limit ?? Number.MAX_SAFE_INTEGER);
  notify();
};

// ─── Read accessors ───────────────────────────────────────────────────────────

/** The daily limit the server last sent, or null if it hasn't sent one yet. */
export const dailyLimit = (feature) => {
  const limit = ls.get(LIMIT_KEY(feature), null);
  return Number.isFinite(limit) ? limit : null;
};

const getUsed = (feature) => {
  return ls.get(USED_KEY(feature), 0);
};

/** Uses left today, or null when the limit isn't known (then only a 429 blocks). */
export const remainingUsage = (feature) => {
  const limit = dailyLimit(feature);
  const used = getUsed(feature);
  if (limit === null) return used >= Number.MAX_SAFE_INTEGER ? 0 : null;
  return Math.max(0, limit - used);
};

export const canUseFeature = (feature) => remainingUsage(feature) !== 0;

/** When today's count resets (ISO 8601), as the server last said; null once it has passed. */
export const resetTime = (feature) => {
  const resetAt = ls.get(RESET_KEY(feature), null);
  if (!resetAt || Date.parse(resetAt) <= Date.now()) return null;
  return resetAt;
};

/** True when the server said a higher (Premium) limit is available to this account. */
export const upgradeAvailable = () => ls.get(UPGRADE_KEY, false) === true;

export const getFeatureMeta = (feature) => {
  return FEATURE_META[feature] || { displayName: feature, iconName: 'Help', unitName: 'uses' };
};

// ─── API interceptor handlers ─────────────────────────────────────────────────

export const handleSuccessHeaders = (headers, url) => {
  const key = featureForPath(url) || mapBackendFeature(headers?.['x-feature-name']);
  if (!key) return;
  // The server only exposes these headers to the browser once its CORS lists them
  const featureLimit = headers?.['x-feature-limit'];
  if (featureLimit != null && featureLimit !== '') setLimit(key, +featureLimit);
  const resetAt = headers?.['x-feature-reset'];
  setResetAt(key, resetAt);
  // An answer from before today's reset says nothing about today's count
  if (resetAt && Date.parse(resetAt) <= Date.now()) return;
  const remaining = headers?.['x-feature-remaining'];
  if (remaining == null || remaining === '' || !setRemaining(key, +remaining)) increment(key);
};

export const handleLimitExceeded = (headers, body, url) => {
  const key = mapBackendFeature(body?.feature)
    || featureForPath(url)
    || mapBackendFeature(headers?.['x-feature-name']);
  if (!key) return;
  const resetAt = body?.resetAt || headers?.['x-feature-reset'];
  // A refusal for a day that has already reset (it arrived after the reset) must not
  // block the new day
  const resetMs = resetAt ? Date.parse(resetAt) : NaN;
  if (Number.isFinite(resetMs) && resetMs <= Date.now()) return;
  setResetAt(key, resetAt);
  const featureLimit = headers?.['x-feature-limit'];
  if (featureLimit != null && featureLimit !== '') ls.set(LIMIT_KEY(key), +featureLimit);
  // The server names an upgrade only for free accounts
  ls.set(UPGRADE_KEY, Boolean(body?.upgrade));
  exhaust(key);
};

/**
 * Store the answer from GET /v4/config/limits?usage=1: { features: { calculateRewards:
 * { limit, remaining }, ... } } for this account, and the reset time from its X-Feature-Reset
 * header. An API without ?usage=1 answers { calculateRewards: limit, ... } instead.
 * askedAt: when the request was sent (ms).
 */
export const applyServerLimits = (limits, resetAt, askedAt = Date.now()) => {
  if (!limits || typeof limits !== 'object') return;
  Object.entries(BACKEND_FEATURE).forEach(([feature, backendName]) => {
    const entry = limits.features?.[backendName];
    const value = entry ? entry.limit : limits[backendName];
    if (Number.isFinite(value)) ls.set(LIMIT_KEY(feature), value);
    setResetAt(feature, resetAt);
    const refusedSince = refusedAt.get(USED_KEY(feature)) >= askedAt;
    if (!refusedSince && (!resetAt || Date.parse(resetAt) > Date.now())) setRemaining(feature, entry?.remaining);
  });
  notify();
};

// ─── Reset ────────────────────────────────────────────────────────────────────

export const resetUsageState = () => {
  refusedAt.clear();
  const today = todayStr();
  Object.values(RateLimitedFeature).forEach((feature) => {
    ls.remove(`feature_used_${feature}_${today}`);
    ls.remove(LIMIT_KEY(feature));
    ls.remove(RESET_KEY(feature));
  });
  ls.remove(UPGRADE_KEY);
  notify();
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

// '/v4/calculateRewards?country=in' or '/calculateRewards' -> 'calculator'
const featureForPath = (url) => {
  if (!url || typeof url !== 'string') return null;
  const path = url.split('?')[0].replace(/^\/v4(?=\/)/, '');
  return FEATURE_PATHS[path] || null;
};

/** Web feature for a ccreward-api feature name ('calculateRewards' -> 'calculator'). */
export const mapBackendFeatureName = (backendName) => mapBackendFeature(backendName);

const mapBackendFeature = (backendName) => {
  if (!backendName || typeof backendName !== 'string') return null;
  const lower = backendName.toLowerCase();
  if (lower.includes('reward') || lower.includes('calculator') || lower === 'calculaterewards') {
    return RateLimitedFeature.CALCULATOR;
  }
  if (lower.includes('bestcard') || lower.includes('best_card') || lower === 'calculatebestcard') {
    return RateLimitedFeature.BEST_CARD;
  }
  if (lower.includes('transfer')) {
    return RateLimitedFeature.TRANSFERS;
  }
  return null;
};

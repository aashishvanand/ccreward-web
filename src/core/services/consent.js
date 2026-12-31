// Analytics consent (opt-in model).
//
// The choice is stored on the device under 'analytics-consent':
//   'granted'  — analytics may run
//   'denied'   — Google Analytics, Firebase Performance and Microsoft Clarity
//                do not load
//   absent     — undecided: nothing loads until the visitor accepts in the
//                consent banner
//
// Error and crash reports (crashlytics) are NOT gated: they are diagnostic
// data needed to keep the service working. They carry no account ID, but the
// Firebase SDK adds a random session ID and, when it has one, an installation ID.

const STORAGE_KEY = 'analytics-consent';
const VALID_VALUES = ['granted', 'denied'];
// The choice made on this page, kept on window as well so it holds when storage is blocked.
// public/scripts/clarity.js (a plain script) reads the same property.
const MEMORY_KEY = '__analyticsConsent';

const readMemory = () => {
    const value = window[MEMORY_KEY];
    return VALID_VALUES.includes(value) ? value : null;
};

/**
 * The stored consent value, or null when undecided (or when storage is
 * blocked / during SSR — both behave like undecided).
 */
export const getAnalyticsConsent = () => {
    if (typeof window === 'undefined') return null;
    try {
        const value = localStorage.getItem(STORAGE_KEY);
        if (VALID_VALUES.includes(value)) return value;
    } catch {
        // Storage blocked: fall back to this page's choice
    }
    return readMemory();
};

/** True only once the visitor has accepted analytics. */
export const isAnalyticsAllowed = () => getAnalyticsConsent() === 'granted';

// Stops what's already running on this page: the GA4 disable flag stops gtag collection,
// and Clarity is told to erase its cookies and stop recording (queued if its script hasn't
// loaded yet).
const stopRunningAnalytics = () => {
    const measurementId = process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID;
    if (measurementId) {
        // GA4 checks this flag before every collect request
        window[`ga-disable-${measurementId}`] = true;
    }
    if (typeof window.clarity === 'function') {
        try {
            // Documented: erases Clarity's cookies and stops tracking until consent is given
            window.clarity('consent', false);
            // clarity-js API: ends the recorder for this page
            window.clarity('stop');
        } catch {
            // Clarity failed to load or changed its API: nothing more to stop
        }
    }
};

/**
 * Store the choice. Accepting starts analytics on this page (AnalyticsProvider and
 * public/scripts/clarity.js listen for the event below); declining stops any that run.
 */
export const setAnalyticsConsent = (value) => {
    if (!VALID_VALUES.includes(value)) return;
    window[MEMORY_KEY] = value;
    try {
        localStorage.setItem(STORAGE_KEY, value);
    } catch {
        // Storage blocked: the choice holds for this session only.
    }
    if (value === 'denied') stopRunningAnalytics();
    window.dispatchEvent(new CustomEvent('analytics-consent-change', { detail: value }));
};

/**
 * Forget a stored choice (the footer's "Analytics choices" link): the banner
 * reappears on the next load, and analytics stay off until a new choice is
 * made. Anything running on this page stops now.
 */
export const resetAnalyticsConsent = () => {
    stopRunningAnalytics();
    delete window[MEMORY_KEY];
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch {
        // Storage blocked: nothing to clear.
    }
};

/** Listen for consent changes (e.g. the banner being answered). */
export const onAnalyticsConsentChange = (callback) => {
    window.addEventListener('analytics-consent-change', callback);
    return () => window.removeEventListener('analytics-consent-change', callback);
};

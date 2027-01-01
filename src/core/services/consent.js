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
            // Erases Clarity's cookies, but it then restarts without cookies after 250 ms
            window.clarity('consent', false);
            // So this is needed too: it's queued until that restart and ends the recorder
            window.clarity('stop');
        } catch {
            // Clarity failed to load or changed its API: nothing more to stop
        }
    }
};

// Makes this page follow a choice ('granted', 'denied', or null for none) and tells the
// listeners: AnalyticsProvider, Firebase Performance, the banner and public/scripts/clarity.js.
const applyChoice = (value) => {
    if (value) window[MEMORY_KEY] = value;
    else delete window[MEMORY_KEY];

    if (value === 'granted') {
        // Left over from an earlier decline or withdrawal on this page
        delete window[`ga-disable-${process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID}`];
    } else {
        stopRunningAnalytics();
    }
    window.dispatchEvent(new CustomEvent('analytics-consent-change', { detail: value }));
};

/** Store the choice. Accepting starts analytics on this page; declining stops any that run. */
export const setAnalyticsConsent = (value) => {
    if (!VALID_VALUES.includes(value)) return;
    try {
        localStorage.setItem(STORAGE_KEY, value);
    } catch {
        // Storage blocked: the choice holds for this session only.
    }
    applyChoice(value);
};

/**
 * Forget a stored choice (the footer's "Analytics choices" link): the banner
 * reappears on the next load, and analytics stay off until a new choice is
 * made. Anything running on this page stops now.
 */
export const resetAnalyticsConsent = () => {
    try {
        localStorage.removeItem(STORAGE_KEY);
    } catch {
        // Storage blocked: nothing to clear.
    }
    applyChoice(null);
};

// A choice made in another tab applies here too. Without this, a tab that was accepted in
// would keep its own copy of 'granted' after consent is withdrawn elsewhere.
const followStoredChoice = () => {
    let value;
    try {
        value = localStorage.getItem(STORAGE_KEY);
    } catch {
        return; // Storage blocked: tabs can't share a choice
    }
    applyChoice(VALID_VALUES.includes(value) ? value : null);
};

if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
        // key is null when the whole storage was cleared
        if (event.key === STORAGE_KEY || event.key === null) followStoredChoice();
    });
    // Pages in the back/forward cache miss storage events
    window.addEventListener('pageshow', (event) => {
        if (event.persisted) followStoredChoice();
    });
}

/** Listen for consent changes (null when it was withdrawn), in this tab or another. */
export const onAnalyticsConsentChange = (callback) => {
    window.addEventListener('analytics-consent-change', callback);
    return () => window.removeEventListener('analytics-consent-change', callback);
};

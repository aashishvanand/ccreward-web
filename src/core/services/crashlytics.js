// src/core/services/crashlytics.js - Firebase Crashlytics Implementation
import { getSafePageUrl } from '@/core/utils/safeUrl';

// The real Firebase Crashlytics web SDK is initialized in
// src/instrumentation-client.js, before hydration, so it can capture uncaught
// errors. Errors caught by React error boundaries, route error pages and API
// wrappers are forwarded from here. The SDK is lazy-loaded so this module stays
// safe to evaluate during SSR.
let crashlyticsSdkPromise = null;

// These events are captured automatically by the SDK's global listeners;
// forwarding them again would report every error twice.
const AUTO_CAPTURED_ERRORS = new Set([
    'global_javascript_error',
    'unhandled_promise_rejection',
]);

const getCrashlyticsSdk = () => {
    if (typeof window === 'undefined') return null;
    if (!crashlyticsSdkPromise) {
        crashlyticsSdkPromise = Promise.all([
            import('firebase/crashlytics'),
            import('@/firebase'),
        ])
            .then(([sdk, { firebaseApp }]) => {
                // Must match the options used in src/instrumentation-client.js;
                // getCrashlytics() throws if called with different options.
                const appVersion = process.env.NEXT_PUBLIC_APP_VERSION;
                return {
                    sdk,
                    crashlytics: sdk.getCrashlytics(
                        firebaseApp,
                        appVersion ? { appVersion } : undefined
                    ),
                };
            })
            .catch((error) => {
                // Don't cache a failed chunk load; the next error can retry.
                crashlyticsSdkPromise = null;
                throw error;
            });
    }
    return crashlyticsSdkPromise;
};

// Never forward raw payloads or duplicate stack traces as attributes: request
// bodies can contain tokens and Crashlytics already receives the error stack.
// Nor who hit the error: crash reports are sent even when analytics are declined,
// and privacy policy 1.3 says they don't include the account ID. (The SDK adds its own
// random session and installation IDs, which the policy discloses.)
const OMITTED_ATTRIBUTES = new Set(['request_data', 'error_stack', 'stack', 'user_id', 'session_id']);

// Crashlytics attributes must be primitives (string, number or boolean).
const toCrashlyticsAttributes = (info) => {
    const attributes = {};
    for (const [key, value] of Object.entries(info)) {
        if (OMITTED_ATTRIBUTES.has(key)) continue;
        if (value === null || value === undefined) continue;
        if (typeof value === 'string') {
            attributes[key] = value.slice(0, 1024);
        } else if (typeof value === 'number' || typeof value === 'boolean') {
            attributes[key] = value;
        }
    }
    return attributes;
};

const forwardCaughtError = (errorName, errorInfo) => {
    if (AUTO_CAPTURED_ERRORS.has(errorName)) return;

    const sdkPromise = getCrashlyticsSdk();
    if (!sdkPromise) return;

    sdkPromise
        .then(({ sdk, crashlytics }) => {
            const message = errorInfo.error_message || errorInfo.message || errorName;
            const stack = errorInfo.error_stack || errorInfo.stack;
            const error = new Error(message);
            if (stack) error.stack = stack;
            sdk.recordError(crashlytics, error, toCrashlyticsAttributes({
                error_name: errorName,
                ...errorInfo,
            }));
        })
        .catch((error) => {
            if (process.env.NODE_ENV === 'development') {
                console.warn('Crashlytics recordError failed:', error);
            }
        });
};

// Public entry point for other client-side trackers (for example
// errorTracking.js) to send caught errors through the same sanitising path.
// The URL is rewritten to drop query strings and fragments (email-link codes,
// checkout ids) before leaving the browser.
export const forwardErrorToCrashlytics = (errorName, errorInfo = {}) => {
    if (typeof window === 'undefined') return;

    forwardCaughtError(errorName, {
        ...errorInfo,
        page_url: getSafePageUrl(),
        page_title: document.title,
        app_version: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
        environment: process.env.NODE_ENV || 'unknown',
    });
};

let crashlytics = null;
let isInitialized = false;

// Initialize Crashlytics (web version uses different approach)
export const initializeCrashlytics = async () => {
    if (typeof window === 'undefined') return false;
    if (isInitialized) return true;

    try {
        // For web, we'll implement a custom crash reporting system
        // that integrates with Firebase Analytics for error tracking

        // Set up global error handlers
        setupGlobalErrorHandlers();

        // Set up unhandled promise rejection handler
        setupUnhandledRejectionHandler();

        // Set up performance observer for monitoring
        setupPerformanceMonitoring();

        isInitialized = true;
        return true;
    } catch (error) {
        if (process.env.NODE_ENV === 'development') {
            console.error('❌ Error initializing crashlytics:', error);
        }
        return false;
    }
};

// Setup global error handlers
function setupGlobalErrorHandlers() {
    window.addEventListener('error', (event) => {
        const errorInfo = {
            message: event.message,
            filename: event.filename,
            lineno: event.lineno,
            colno: event.colno,
            stack: event.error?.stack,
            timestamp: new Date().toISOString(),
            url: getSafePageUrl(),
            type: 'javascript_error'
        };

        recordError('global_javascript_error', errorInfo);
    });
}

// Setup unhandled promise rejection handler
function setupUnhandledRejectionHandler() {
    window.addEventListener('unhandledrejection', (event) => {
        const errorInfo = {
            reason: event.reason?.toString() || 'Unknown promise rejection',
            stack: event.reason?.stack,
            timestamp: new Date().toISOString(),
            url: getSafePageUrl(),
            type: 'unhandled_promise_rejection'
        };

        recordError('unhandled_promise_rejection', errorInfo);
    });
}

// Setup performance monitoring
function setupPerformanceMonitoring() {
    if ('PerformanceObserver' in window) {
        // Monitor Long Tasks
        try {
            const longTaskObserver = new PerformanceObserver((list) => {
                for (const entry of list.getEntries()) {
                    if (entry.duration > 50) { // Tasks longer than 50ms
                        recordPerformanceIssue('long_task', {
                            duration: entry.duration,
                            startTime: entry.startTime,
                            name: entry.name,
                            timestamp: new Date().toISOString()
                        });
                    }
                }
            });
            longTaskObserver.observe({ entryTypes: ['longtask'] });
        } catch (error) {
            if (process.env.NODE_ENV === 'development') {
                console.warn('Long task observer not supported');
            }
        }
        // Layout shifts are measured once, as CLS, in analytics.js
    }
}

// Record custom errors
export const recordError = (errorName, errorInfo = {}) => {
    // Forward caught errors to Firebase Crashlytics even if the gtag-based
    // tracking below hasn't finished initializing yet (idle callback).
    forwardErrorToCrashlytics(errorName, errorInfo);

    if (!isInitialized) return;

    try {
        const enhancedErrorInfo = {
            ...errorInfo,
            error_name: errorName,
            timestamp: new Date().toISOString(),
            session_id: getSessionId(),
            page_url: getSafePageUrl(),
            page_title: document.title,
            app_version: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
            build_time: process.env.NEXT_PUBLIC_BUILD_TIME || 'unknown',
            environment: process.env.NODE_ENV || 'unknown'
        };

        // Send to Firebase Analytics as a custom event
        if (typeof window !== 'undefined' && window.gtag) {
            window.gtag('event', 'exception', {
                description: errorName,
                fatal: errorInfo.fatal || false,
                custom_map: enhancedErrorInfo
            });
        }

        // Also log to console in development
        if (process.env.NODE_ENV === 'development') {
            console.error('🚨 Crashlytics Error:', errorName, enhancedErrorInfo);
        }

        // Store critical errors locally for later analysis
        storeCriticalError(errorName, enhancedErrorInfo);

    } catch (error) {
        if (process.env.NODE_ENV === 'development') {
            console.error('Error recording crash:', error);
        }
    }
};

// Record non-fatal errors
export const recordNonFatalError = (errorName, errorInfo = {}) => {
    recordError(errorName, { ...errorInfo, fatal: false });
};

// Record fatal errors
export const recordFatalError = (errorName, errorInfo = {}) => {
    recordError(errorName, { ...errorInfo, fatal: true });
};

// Record performance issues
export const recordPerformanceIssue = (issueName, issueInfo = {}) => {
    if (!isInitialized) return;

    try {
        const performanceInfo = {
            issue_name: issueName,
            timestamp: new Date().toISOString(),
            session_id: getSessionId(),
            page_url: getSafePageUrl(),
            ...issueInfo
        };

        // Send to Firebase Analytics
        if (typeof window !== 'undefined' && window.gtag) {
            window.gtag('event', 'performance_issue', {
                event_category: 'Performance',
                event_label: issueName,
                custom_map: performanceInfo
            });
        }

        if (process.env.NODE_ENV === 'development') {
            console.warn('⚠️ Performance Issue:', issueName, performanceInfo);
        }
    } catch (error) {
        if (process.env.NODE_ENV === 'development') {
            console.error('Error recording performance issue:', error);
        }
    }
};

// Set user identifier for crash reports
export const setCrashlyticsUserId = (userId) => {
    try {
        sessionStorage.setItem('crashlytics_user_id', userId);

        // Also set in Google Analytics
        if (typeof window !== 'undefined' && window.gtag) {
            window.gtag('config', process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID, {
                user_id: userId
            });
        }
    } catch (error) {
        if (process.env.NODE_ENV === 'development') {
            console.error('Error setting crashlytics user ID:', error);
        }
    }
};

// Set custom keys for additional context
export const setCrashlyticsCustomKey = (key, value) => {
    try {
        const customKeys = JSON.parse(sessionStorage.getItem('crashlytics_custom_keys') || '{}');
        customKeys[key] = value;
        sessionStorage.setItem('crashlytics_custom_keys', JSON.stringify(customKeys));
    } catch (error) {
        if (process.env.NODE_ENV === 'development') {
            console.error('Error setting crashlytics custom key:', error);
        }
    }
};

// Get custom keys
function getCustomKeys() {
    try {
        return JSON.parse(sessionStorage.getItem('crashlytics_custom_keys') || '{}');
    } catch {
        return {};
    }
}

// Log breadcrumb for debugging
export const logBreadcrumb = (message, category = 'info', data = {}) => {
    try {
        const breadcrumbs = JSON.parse(sessionStorage.getItem('crashlytics_breadcrumbs') || '[]');

        const breadcrumb = {
            message,
            category,
            timestamp: new Date().toISOString(),
            data,
            level: getBreadcrumbLevel(category)
        };

        breadcrumbs.push(breadcrumb);

        // Keep only last 50 breadcrumbs
        if (breadcrumbs.length > 50) {
            breadcrumbs.shift();
        }

        sessionStorage.setItem('crashlytics_breadcrumbs', JSON.stringify(breadcrumbs));

    } catch (error) {
        if (process.env.NODE_ENV === 'development') {
            console.error('Error logging breadcrumb:', error);
        }
    }
};

// React Error Boundary integration. Callers should pass all boundary context
// (error id, component name, React version) so a single report is recorded.
export const handleReactError = (error, errorInfo = {}) => {
    const reactErrorInfo = {
        error_id: errorInfo.errorId,
        error_message: error.message,
        error_stack: error.stack,
        component_stack: errorInfo.componentStack,
        component_name: errorInfo.componentName || 'Unknown',
        error_boundary: true,
        fatal: true,
        react_version: errorInfo.reactVersion || 'unknown',
        page_url: getSafePageUrl(),
    };

    recordFatalError('react_error_boundary', reactErrorInfo);
};

// API Error tracking
export const recordAPIError = (endpoint, statusCode, errorMessage, requestData = {}) => {
    const apiErrorInfo = {
        endpoint,
        status_code: statusCode,
        error_message: errorMessage,
        request_data: JSON.stringify(requestData).substring(0, 1000), // Limit size
        response_time: requestData.responseTime || 0,
        retry_count: requestData.retryCount || 0,
        api_error: true
    };

    recordNonFatalError('api_error', apiErrorInfo);
};

// Helper functions
function getSessionId() {
    return sessionStorage.getItem('analytics_session_id') || 'unknown';
}

function getBreadcrumbLevel(category) {
    const levels = {
        error: 'error',
        warning: 'warning',
        info: 'info',
        debug: 'debug',
        navigation: 'info',
        user: 'info',
        network: 'info'
    };
    return levels[category] || 'info';
}

function storeCriticalError(errorName, errorInfo) {
    try {
        const criticalErrors = JSON.parse(localStorage.getItem('critical_errors') || '[]');

        criticalErrors.push({
            error_name: errorName,
            timestamp: new Date().toISOString(),
            ...errorInfo
        });

        // Keep only last 10 critical errors
        if (criticalErrors.length > 10) {
            criticalErrors.shift();
        }

        localStorage.setItem('critical_errors', JSON.stringify(criticalErrors));
    } catch (error) {
        if (process.env.NODE_ENV === 'development') {
            console.error('Error storing critical error:', error);
        }
    }
}

// Get stored critical errors (useful for debugging)
export const getCriticalErrors = () => {
    try {
        return JSON.parse(localStorage.getItem('critical_errors') || '[]');
    } catch {
        return [];
    }
};

// Clear stored errors
export const clearStoredErrors = () => {
    try {
        localStorage.removeItem('critical_errors');
        sessionStorage.removeItem('crashlytics_breadcrumbs');
    } catch (error) {
        if (process.env.NODE_ENV === 'development') {
            console.error('Error clearing stored errors:', error);
        }
    }
};
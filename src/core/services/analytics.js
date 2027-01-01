// src/core/services/analytics.js - Client-Side Only Firebase Analytics & Performance
import { firebaseApp } from '@/firebase';
import { getSafeReferrer, stripUrlQuery } from '@/core/utils/safeUrl';
import { runAfterYield } from '@/core/utils/scheduler';
import { isAnalyticsAllowed, onAnalyticsConsentChange } from './consent';

let analytics = null;
let firebasePerformance = null;
let isInitialized = false;

// Hold references to dynamically imported functions
let logEventFn = null;
let setUserIdFn = null;
let setUserPropertiesFn = null;
let traceFn = null;

let initPromise = null;

const READY_EVENT = 'analytics-ready';

/** True when an event logged now is sent: analytics have started and the visitor accepts them. */
const canLogEvents = () => Boolean(analytics) && isInitialized && isAnalyticsAllowed();

/** Calls back whenever canLogEvents() may have changed. */
const onCanLogEventsChange = (callback) => {
    window.addEventListener(READY_EVENT, callback);
    const stopListening = onAnalyticsConsentChange(callback);
    return () => {
        window.removeEventListener(READY_EVENT, callback);
        stopListening();
    };
};

// Initialize analytics and performance monitoring (client-side only).
// Idempotent: every caller shares one initialization, so events, observers and
// listeners are only set up once.
const initializeAnalytics = () => {
    if (typeof window === 'undefined') {
        return Promise.resolve(false);
    }
    if (!initPromise) {
        initPromise = runInitializeAnalytics().then((ready) => {
            if (!ready) initPromise = null; // Allow a later retry after a failure
            return ready;
        });
    }
    return initPromise;
};

const runInitializeAnalytics = async () => {
    // Consent gate (opt-in): until the visitor accepts, neither analytics nor
    // performance monitoring loads or reports.
    if (!isAnalyticsAllowed()) return false;

    try {
        // Dynamic imports
        const { getAnalytics, logEvent, setUserId, setUserProperties } = await import('firebase/analytics');
        const { getPerformance, trace } = await import('firebase/performance');

        // The visitor may have changed their choice while the SDKs were loading
        if (!isAnalyticsAllowed()) return false;

        // Store functions for later use
        logEventFn = logEvent;
        setUserIdFn = setUserId;
        setUserPropertiesFn = setUserProperties;
        traceFn = trace;

        // Initialize Analytics
        analytics = getAnalytics(firebaseApp);


        // Initialize Performance Monitoring
        try {
            firebasePerformance = getPerformance(firebaseApp);
            // The GA disable flag doesn't cover Firebase Performance: a decline on this page
            // has to switch off its automatic and custom traces too.
            onAnalyticsConsentChange(({ detail }) => {
                const allowed = detail === 'granted';
                firebasePerformance.instrumentationEnabled = allowed;
                firebasePerformance.dataCollectionEnabled = allowed;
            });

            // Set up automatic performance monitoring
            setupClientSidePerformanceMonitoring();
            setupNetworkMonitoring();


        } catch (perfError) {
            console.warn('⚠️ Performance monitoring not available:', perfError);
        }

        isInitialized = true;

        // Log initial app_open event (data-minimized — no user-agent or fingerprinting fields)
        try {
            logAnalyticsEvent('app_open', {
                timestamp: new Date().toISOString(),
                referrer: getSafeReferrer(),
            });
        } catch (eventError) {
            console.warn('⚠️ Failed to log initial app_open event:', eventError);
        }
        window.dispatchEvent(new Event(READY_EVENT));

        return true;
    } catch (error) {
        console.error('❌ Error initializing analytics:', error);
        return false;
    }
};

function generateSecureRandomString(length = 9) {
    const randomBytes = new Uint8Array(length);

    // Use crypto.getRandomValues for cryptographically secure randomness
    if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
        window.crypto.getRandomValues(randomBytes);
    } else if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        crypto.getRandomValues(randomBytes);
    } else {
        // Fallback for environments without crypto API (should be rare)
        throw new Error('Crypto API not available for secure random generation');
    }

    // Convert bytes to base36 string (0-9, a-z)
    return Array.from(randomBytes)
        .map(byte => (byte % 36).toString(36))
        .join('');
}

// Enhanced event logging (client-side only)
const logAnalyticsEvent = (eventName, eventParams = {}) => {
    // Only run on client-side. The consent check also covers a mid-session
    // decline, when analytics were initialized before the visitor said no.
    if (typeof window === 'undefined' || !canLogEvents()) {

        return;
    }

    try {
        // Data-minimized event enrichment.
        // Removed: user_agent, screen dimensions, device_memory, connection_type,
        // and memory metrics to reduce fingerprinting surface and privacy exposure.
        const enrichedParams = {
            ...eventParams,
            app_version: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
            timestamp: new Date().toISOString(),
            session_id: getOrCreateSessionId(),
            page_url: window.location.pathname, // path only, not full URL with query params
            page_title: document.title,
        };

        // Log to Firebase Analytics. Params are captured above, at the time of
        // the event; sending is deferred so it never adds to the processing
        // time of the interaction that triggered it (INP).
        if (logEventFn) {
            runAfterYield(() => {
                try {
                    logEventFn(analytics, eventName, enrichedParams);
                } catch (error) {
                    console.error('❌ Error logging analytics event:', error);
                }
            });
        }

    } catch (error) {
        console.error('❌ Error logging analytics event:', error);
    }
};

// Create and manage performance traces (client-side only)
const createPerformanceTrace = (traceName) => {
    if (!firebasePerformance || !isInitialized || typeof window === 'undefined') {
        return null;
    }

    try {
        if (!traceFn) return null;
        const traceObj = traceFn(firebasePerformance, traceName);
        return traceObj;
    } catch (error) {
        console.error('❌ Error creating performance trace:', error);
        return null;
    }
};

// Start performance trace
const startPerformanceTrace = (traceName, customAttributes = {}) => {
    const traceObj = createPerformanceTrace(traceName);
    if (!traceObj) return null;

    try {
        traceObj.start();

        // Add custom attributes with validation
        Object.entries(customAttributes).forEach(([key, value]) => {
            // Firebase Performance requires non-empty string values
            const stringValue = String(value || 'unknown').trim();
            if (stringValue && stringValue !== 'undefined' && stringValue !== 'null') {
                try {
                    traceObj.putAttribute(key, stringValue);
                } catch (attrError) {
                    if (process.env.NODE_ENV === 'development') {
                        console.warn(`Failed to set attribute ${key}:`, attrError);
                    }
                }
            }
        });

        return traceObj;
    } catch (error) {
        console.error('❌ Error starting performance trace:', error);
        return null;
    }
};

// Stop performance trace
const stopPerformanceTrace = (traceObj, customMetrics = {}) => {
    if (!traceObj) return;

    try {
        // Add custom metrics before stopping with validation
        Object.entries(customMetrics).forEach(([key, value]) => {
            // Firebase Performance requires positive numbers for metrics
            const numericValue = Number(value);
            if (!isNaN(numericValue) && numericValue >= 0) {
                try {
                    traceObj.putMetric(key, numericValue);
                } catch (metricError) {
                    if (process.env.NODE_ENV === 'development') {
                        console.warn(`Failed to set metric ${key}:`, metricError);
                    }
                }
            }
        });

        traceObj.stop();
    } catch (error) {
        console.error('❌ Error stopping performance trace:', error);
    }
};

// Setup client-side performance monitoring
function setupClientSidePerformanceMonitoring() {
    if (typeof window === 'undefined') return;

    // Monitor page load performance. Initialization runs in idle time, so the
    // load event may already have fired.
    const onLoad = (callback) => {
        if (document.readyState === 'complete') callback();
        else window.addEventListener('load', callback, { once: true });
    };
    onLoad(() => {
        setTimeout(() => {
            const navigation = window.performance.getEntriesByType('navigation')[0];
            if (navigation) {
                logAnalyticsEvent('page_load_performance', {
                    // PerformanceNavigationTiming values are already relative
                    // to navigation start (it has no navigationStart field).
                    load_time: Math.round(navigation.loadEventEnd),
                    dom_interactive: Math.round(navigation.domInteractive),
                    dom_complete: Math.round(navigation.domComplete),
                    first_paint: getFirstPaint(),
                    first_contentful_paint: getFirstContentfulPaint()
                    // LCP is reported once, as a core_web_vital event.
                });
            }
        }, 1000);
    });

    // Monitor Core Web Vitals (client-side only)
    setupCoreWebVitals();

    // Monitor page visibility changes
    setupVisibilityTracking();
}

// Setup Core Web Vitals monitoring (client-side only).
// Uses the web-vitals library, which reports each metric once with its final
// value (LCP and CLS when the page is hidden, INP for the slowest interaction)
// and handles bfcache restores and other edge cases. INP replaces FID, which
// is no longer a Core Web Vital.
async function setupCoreWebVitals() {
    if (typeof window === 'undefined') return;

    try {
        const { onLCP, onINP, onCLS } = await import('web-vitals/attribution');
        const toRating = (rating) => rating.replace('-', '_'); // needs-improvement -> needs_improvement

        onLCP((metric) => {
            logAnalyticsEvent('core_web_vital', {
                metric_name: 'largest_contentful_paint',
                value: Math.round(metric.value),
                rating: toRating(metric.rating),
                lcp_element: metric.attribution.target,
                lcp_resource_load_delay: Math.round(metric.attribution.resourceLoadDelay),
                lcp_render_delay: Math.round(metric.attribution.elementRenderDelay),
            });
        });

        onINP((metric) => {
            const { attribution } = metric;
            // Find the longest script that ran in the interaction's long
            // animation frames (Long Animation Frames API, Chromium only).
            let longestScript;
            for (const frame of attribution.longAnimationFrameEntries || []) {
                for (const script of frame.scripts || []) {
                    if (!longestScript || script.duration > longestScript.duration) {
                        longestScript = script;
                    }
                }
            }
            logAnalyticsEvent('core_web_vital', {
                metric_name: 'interaction_to_next_paint',
                value: Math.round(metric.value),
                rating: toRating(metric.rating),
                // INP subparts: where the time went.
                inp_target: attribution.interactionTarget,
                inp_input_delay: Math.round(attribution.inputDelay),
                inp_processing_duration: Math.round(attribution.processingDuration),
                inp_presentation_delay: Math.round(attribution.presentationDelay),
                // Long Animation Frame attribution (Chromium only).
                inp_script_source: longestScript?.sourceURL || undefined,
                inp_script_function: longestScript?.sourceFunctionName || undefined,
                inp_script_duration: longestScript ? Math.round(longestScript.duration) : undefined,
                inp_forced_style_layout: longestScript ? Math.round(longestScript.forcedStyleAndLayoutDuration) : undefined,
            });
        });

        onCLS((metric) => {
            logAnalyticsEvent('core_web_vital', {
                metric_name: 'cumulative_layout_shift',
                value: Math.round(metric.value * 1000) / 1000,
                rating: toRating(metric.rating),
                cls_largest_shift_target: metric.attribution.largestShiftTarget,
            });
        });
    } catch (error) {
        console.warn('⚠️ Core Web Vitals monitoring not available:', error);
    }
}

// Setup visibility tracking
function setupVisibilityTracking() {
    if (typeof window === 'undefined') return;

    let pageStartTime = Date.now();
    let isPageVisible = !document.hidden;

    const handleVisibilityChange = () => {
        const now = Date.now();

        if (document.hidden && isPageVisible) {
            // Page became hidden
            const engagementTime = now - pageStartTime;
            logAnalyticsEvent('page_engagement', {
                engagement_time_ms: engagementTime,
                page_path: window.location.pathname,
                visibility_state: 'hidden'
            });
            isPageVisible = false;
        } else if (!document.hidden && !isPageVisible) {
            // Page became visible
            pageStartTime = now;
            isPageVisible = true;
            logAnalyticsEvent('page_engagement', {
                page_path: window.location.pathname,
                visibility_state: 'visible'
            });
        }
    };

    // visibilitychange to 'hidden' is the reliable end-of-session signal; it
    // also fires before unload, so no unload/beforeunload handler is needed.
    document.addEventListener('visibilitychange', handleVisibilityChange);
}

// Enhanced page view tracking (client-side only)
const trackPageView = (path, additionalData = {}) => {
    if (!analytics || typeof window === 'undefined') return;

    try {
        // Start page view performance trace
        const pageViewTrace = startPerformanceTrace('page_view', {
            page_path: path,
            page_title: document.title
        });

        // Data-minimized page view event
        logAnalyticsEvent('page_view', {
            page_path: path,
            page_title: document.title,
            page_referrer: getSafeReferrer(),
            ...additionalData
        });

        // Stop the performance trace after a short delay
        setTimeout(() => {
            if (pageViewTrace) {
                stopPerformanceTrace(pageViewTrace, {
                    page_interactive: 1,
                    scroll_position: getScrollPercentage()
                });
            }
        }, 100);

    } catch (error) {
        console.error('❌ Error logging page view:', error);
    }
};

// User identification and properties (client-side only)
const setUserAnalytics = (userId, userProperties = {}) => {
    if (!analytics || typeof window === 'undefined') return;

    try {
        if (setUserIdFn) {
            setUserIdFn(analytics, userId);
        }

        // Data-minimized user properties.
        // Removed fingerprinting-prone fields: user_agent, screen_resolution,
        // viewport_size, device_memory, connection_speed, timezone, browser, os.
        const enhancedProperties = {
            ...userProperties,
            first_visit: !getStorageItem('user_visited_before'),
            total_sessions: getTotalSessions(),
            user_type: 'authenticated',
            signup_date: userProperties.createdAt || new Date().toISOString(),
            last_login: new Date().toISOString(),
            platform: 'web',
            device_type: getDeviceType(),
        };

        if (setUserPropertiesFn) {
            setUserPropertiesFn(analytics, enhancedProperties);
        }

        // Mark user as visited
        setStorageItem('user_visited_before', 'true');

        // The user's identity is carried by setUserId above; no separate
        // identification event is needed.

    } catch (error) {
        console.error('❌ Error setting user analytics:', error);
    }
};

// Client-side utility functions
function getOrCreateSessionId() {
    if (typeof window === 'undefined') return 'server_session';

    let sessionId = getStorageItem('analytics_session_id', 'session');
    if (!sessionId) {
        const timestamp = Date.now();
        const randomString = generateSecureRandomString(9);
        sessionId = `session_${timestamp}_${randomString}`;
        setStorageItem('analytics_session_id', sessionId, 'session');
    }
    return sessionId;
}

function getClientPerformanceMetrics() {
    // Check if we're on client-side and performance is available
    if (typeof window === 'undefined' || !window.performance || !window.performance.now) {
        return {
            memory_used: 0,
            memory_total: 0,
            memory_limit: 0,
            timing_now: 0,
            page_visibility: 'visible'
        };
    }

    try {
        const memory = window.performance.memory;

        return {
            memory_used: memory ? Math.round(memory.usedJSHeapSize / 1048576) : 0, // MB
            memory_total: memory ? Math.round(memory.totalJSHeapSize / 1048576) : 0, // MB
            memory_limit: memory ? Math.round(memory.jsHeapSizeLimit / 1048576) : 0, // MB
            timing_now: Math.round(performance.now()),
            page_visibility: document ? document.visibilityState : 'visible'
        };
    } catch (error) {
        console.warn('Error getting performance metrics:', error);
        return {
            memory_used: 0,
            memory_total: 0,
            memory_limit: 0,
            timing_now: 0,
            page_visibility: 'visible'
        };
    }
}

function getTotalSessions() {
    const sessions = parseInt(getStorageItem('total_sessions') || '0') + 1;
    setStorageItem('total_sessions', sessions.toString());
    return sessions;
}

function getDeviceType() {
    if (typeof window === 'undefined') return 'unknown';

    const userAgent = navigator.userAgent;
    if (/tablet|ipad|playbook|silk/i.test(userAgent)) return 'tablet';
    if (/mobile|iphone|ipod|android|blackberry|opera|mini|windows\sce|palm|smartphone|iemobile/i.test(userAgent)) return 'mobile';
    return 'desktop';
}

function getBrowserInfo() {
    if (typeof window === 'undefined') return 'unknown';

    const userAgent = navigator.userAgent;
    if (userAgent.includes('Chrome')) return 'Chrome';
    if (userAgent.includes('Firefox')) return 'Firefox';
    if (userAgent.includes('Safari')) return 'Safari';
    if (userAgent.includes('Edge')) return 'Edge';
    return 'Other';
}

function getOSInfo() {
    if (typeof window === 'undefined') return 'unknown';

    const userAgent = navigator.userAgent;
    if (userAgent.includes('Windows')) return 'Windows';
    if (userAgent.includes('Mac')) return 'macOS';
    if (userAgent.includes('Linux')) return 'Linux';
    if (userAgent.includes('Android')) return 'Android';
    if (userAgent.includes('iOS')) return 'iOS';
    return 'Other';
}

function getConnectionType() {
    if (typeof window === 'undefined') return 'unknown';

    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    return connection ? connection.effectiveType : 'unknown';
}

function getDeviceMemory() {
    if (typeof window === 'undefined') return 0;
    return navigator.deviceMemory || 0;
}

function getScrollPercentage() {
    if (typeof window === 'undefined') return 0;

    try {
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
        return scrollHeight > 0 ? Math.round((scrollTop / scrollHeight) * 100) : 0;
    } catch (error) {
        return 0;
    }
}

function getFirstPaint() {
    if (typeof window === 'undefined' || !window.performance || !window.performance.getEntriesByType) return 0;

    try {
        const paintEntries = performance.getEntriesByType('paint');
        const firstPaint = paintEntries.find(entry => entry.name === 'first-paint');
        return firstPaint ? Math.round(firstPaint.startTime) : 0;
    } catch (error) {
        return 0;
    }
}

function getFirstContentfulPaint() {
    if (typeof window === 'undefined' || !window.performance || !window.performance.getEntriesByType) return 0;

    try {
        const paintEntries = performance.getEntriesByType('paint');
        const fcp = paintEntries.find(entry => entry.name === 'first-contentful-paint');
        return fcp ? Math.round(fcp.startTime) : 0;
    } catch (error) {
        return 0;
    }
}

// Safe storage functions (client-side only)
function getStorageItem(key, storageType = 'local') {
    if (typeof window === 'undefined') return null;

    try {
        const storage = storageType === 'session' ? sessionStorage : localStorage;
        return storage.getItem(key);
    } catch (error) {
        console.warn(`Storage access failed for key: ${key}`, error);
        return null;
    }
}

function setStorageItem(key, value, storageType = 'local') {
    if (typeof window === 'undefined') return;

    try {
        const storage = storageType === 'session' ? sessionStorage : localStorage;
        storage.setItem(key, value);
    } catch (error) {
        console.warn(`Storage write failed for key: ${key}`, error);
    }
}

// Specific helper functions for backward compatibility
const logButtonClick = (buttonName, additionalData = {}) => {
    logAnalyticsEvent('button_click', {
        button_name: buttonName,
        click_timestamp: new Date().toISOString(),
        ...additionalData
    });
};

const logFeatureUsage = (featureName, additionalParams = {}) => {
    const featureTrace = startPerformanceTrace(`feature_${featureName}`);

    logAnalyticsEvent('feature_use', {
        feature_name: featureName,
        feature_timestamp: new Date().toISOString(),
        user_session_features: getSessionFeatures(),
        ...additionalParams
    });

    addSessionFeature(featureName);

    if (featureTrace) {
        setTimeout(() => {
            stopPerformanceTrace(featureTrace, {
                feature_name: featureName,
                session_feature_count: getSessionFeatures().length
            });
        }, 100);
    }
};

const logSearchQuery = (query, results = []) => {
    const searchTrace = startPerformanceTrace('search_query');

    logAnalyticsEvent('search', {
        search_term: query,
        search_timestamp: new Date().toISOString(),
        results_count: results.length,
        has_results: results.length > 0,
        search_type: 'general_search'
    });

    if (searchTrace) {
        setTimeout(() => {
            stopPerformanceTrace(searchTrace, {
                results_count: results.length
            });
        }, 100);
    }
};

const logConversion = (conversionType, value = 0, additionalData = {}) => {
    logAnalyticsEvent('conversion', {
        conversion_type: conversionType,
        conversion_value: value,
        conversion_timestamp: new Date().toISOString(),
        ...additionalData
    });
};

const logEngagementEvent = (eventType, engagementTime = 0, additionalData = {}) => {
    logAnalyticsEvent('engagement', {
        engagement_type: eventType,
        engagement_duration: engagementTime,
        engagement_timestamp: new Date().toISOString(),
        ...additionalData
    });
};

const logCalculation = (calculationData = {}) => {
    const calculationTrace = startPerformanceTrace('calculation_performed');

    logAnalyticsEvent('calculation', {
        calculation_type: calculationData.type || 'rewards_calculation',
        calculation_timestamp: new Date().toISOString(),
        amount: calculationData.amount,
        category: calculationData.category,
        card_count: calculationData.cardCount || 0,
        result_rewards: calculationData.totalRewards || 0,
        calculation_method: calculationData.method || 'standard',
        ...calculationData
    });

    if (calculationTrace) {
        setTimeout(() => {
            // Timing data only: what the visitor typed doesn't belong in Firebase Performance
            stopPerformanceTrace(calculationTrace, {
                calculation_type: calculationData.type || 'rewards_calculation',
                card_count: calculationData.cardCount || 0
            });
        }, 100);
    }
};

// Backward compatibility alias for logPageView
const logPageView = (path, additionalData = {}) => {
    trackPageView(path, additionalData);
};

// Setup network monitoring using PerformanceObserver (client-side only).
// This replaces the previous fetch/XHR monkey-patching approach which:
//  1. Created a security surface (intercepted all network traffic)
//  2. Was duplicated in performance.js (double-wrapping)
//  3. Could mask real network errors if the wrapper threw
// PerformanceObserver passively observes completed resource loads without
// modifying any global prototypes.
let networkMonitoringStarted = false;
const setupNetworkMonitoring = () => {
    if (typeof window === 'undefined') {
        return false;
    }
    if (networkMonitoringStarted) return true;
    networkMonitoringStarted = true;

    try {
        if (!('PerformanceObserver' in window)) {
            return false;
        }

        const resourceObserver = new PerformanceObserver((list) => {
            if (!isInitialized) return;

            for (const entry of list.getEntries()) {
                // Only log slow resources (> 2s) to keep volume manageable
                if (entry.duration > 2000) {
                    try {
                        logAnalyticsEvent('slow_network_request', {
                            resource_name: stripUrlQuery(entry.name).substring(0, 100),
                            resource_type: entry.initiatorType,
                            duration: Math.round(entry.duration),
                        });
                    } catch (_) {
                        // Silently fail — analytics must never break the app
                    }
                }
            }
        });

        resourceObserver.observe({ entryTypes: ['resource'] });
        return true;

    } catch (error) {
        console.error('Error setting up network monitoring:', error);
        return false;
    }
};

// Session feature tracking (client-side only)
function getSessionFeatures() {
    if (typeof window === 'undefined') return [];

    try {
        const features = getStorageItem('session_features', 'session');
        return features ? JSON.parse(features) : [];
    } catch (error) {
        return [];
    }
}

function addSessionFeature(featureName) {
    if (typeof window === 'undefined') return;

    try {
        const features = getSessionFeatures();
        if (!features.includes(featureName)) {
            features.push(featureName);
            setStorageItem('session_features', JSON.stringify(features), 'session');
        }
    } catch (error) {
        console.warn('Failed to add session feature:', error);
    }
}

// Export all functions
export {
    canLogEvents,
    onCanLogEventsChange,
    initializeAnalytics,
    logAnalyticsEvent,
    trackPageView,
    setUserAnalytics,
    createPerformanceTrace,
    startPerformanceTrace,
    stopPerformanceTrace,
    logButtonClick,
    logFeatureUsage,
    logSearchQuery,
    logConversion,
    logEngagementEvent,
    logCalculation,
    logPageView,
    setupNetworkMonitoring
};
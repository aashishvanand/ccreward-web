// src/core/services/errorTracking.js - Client-Side Error Tracking for Cloudflare Pages
import { logAnalyticsEvent } from './analytics';
import { getSafePageUrl } from '@/core/utils/safeUrl';
import { forwardErrorToCrashlytics } from './crashlytics';

/**
 * Sanitize error payload to remove potential PII or sensitive data
 */
const sanitizeErrorInfo = (info) => {
    if (!info) return info;

    try {
        const sanitized = {};
        const sensitiveKeys = ['password', 'token', 'auth', 'secret', 'credential', 'credit_card', 'cvv', 'pin', 'email', 'phone'];

        const sanitizeValue = (val, currentKey) => {
            if (val === null || val === undefined) return val;

            if (typeof currentKey === 'string') {
                const lowerKey = currentKey.toLowerCase();
                if (sensitiveKeys.some(sensitive => lowerKey.includes(sensitive))) {
                    return '[REDACTED]';
                }
            }

            if (typeof val === 'object' && !Array.isArray(val)) {
                const newObj = {};
                for (const k in val) {
                    newObj[k] = sanitizeValue(val[k], k);
                }
                return newObj;
            }

            return val;
        };

        for (const key in info) {
            sanitized[key] = sanitizeValue(info[key], key);
        }

        return sanitized;
    } catch (e) {
        return { message: 'Failed to sanitize error info' };
    }
};

/**
 * Record a custom error
 * @param {string} errorName - Name/type of the error
 * @param {Object} errorInfo - Additional error information
 * @param {boolean} isFatal - Whether the error is fatal
 */
const recordError = (errorName, errorInfo = {}, isFatal = false) => {
    if (typeof window === 'undefined') return;

    try {
        const sanitizedInfo = sanitizeErrorInfo(errorInfo);

        // Categorize security events
        const isSecurityEvent = errorName.toLowerCase().includes('auth') ||
            errorName.toLowerCase().includes('security') ||
            errorName.toLowerCase().includes('validation');

        let categoryType = isFatal ? 'fatal' : 'non_fatal';
        if (isSecurityEvent) categoryType = 'security_event';

        const enhancedErrorInfo = {
            error_name: errorName,
            error_type: categoryType,
            timestamp: new Date().toISOString(),
            session_id: getOrCreateSessionId(),
            page_url: getSafePageUrl(),
            page_title: document.title,
            app_version: process.env.NEXT_PUBLIC_APP_VERSION || '1.0.0',
            environment: process.env.NODE_ENV || 'production',
            deployment_platform: 'cloudflare_pages',
            ...sanitizedInfo
        };

        // Handled component/API errors never reach the SDK's global listeners,
        // so forward them to Crashlytics explicitly.
        forwardErrorToCrashlytics(errorName, enhancedErrorInfo);

        // Log to Firebase Analytics
        logAnalyticsEvent('error_occurred', enhancedErrorInfo);

        // Log to console in development
        if (process.env.NODE_ENV === 'development') {
            console.error('🚨 Error tracked:', errorName, enhancedErrorInfo);
        }

        // Store critical errors locally for later analysis
        if (isFatal) {
            storeCriticalError(errorName, enhancedErrorInfo);
        }

    } catch (error) {
        console.error('❌ Error recording error:', error);
    }
};

/**
 * Record a non-fatal error
 * @param {string} errorName - Name of the error
 * @param {Object} errorInfo - Error details
 */
const recordNonFatalError = (errorName, errorInfo = {}) => {
    recordError(errorName, errorInfo, false);
};

/**
 * Record a fatal error
 * @param {string} errorName - Name of the error
 * @param {Object} errorInfo - Error details
 */
const recordFatalError = (errorName, errorInfo = {}) => {
    recordError(errorName, errorInfo, true);
};

/**
 * Set custom attributes for error context
 * @param {Object} attributes - Custom attributes
 */
const setErrorAttributes = (attributes = {}) => {
    if (typeof window === 'undefined') return;

    try {
        const existingAttributes = getStorageItem('error_attributes');
        const currentAttributes = existingAttributes ? JSON.parse(existingAttributes) : {};

        const updatedAttributes = {
            ...currentAttributes,
            ...attributes,
            last_updated: new Date().toISOString()
        };

        setStorageItem('error_attributes', JSON.stringify(updatedAttributes));
    } catch (error) {
        console.error('❌ Error setting error attributes:', error);
    }
};

/**
 * Set user ID for error tracking
 * @param {string} userId - User identifier
 */
const setErrorUserId = (userId) => {
    if (typeof window === 'undefined') return;
    setStorageItem('error_user_id', userId);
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

// Utility functions
function getOrCreateSessionId() {
    if (typeof window === 'undefined') return 'server_session';

    let sessionId = getStorageItem('error_session_id', 'session');
    if (!sessionId) {
        const timestamp = Date.now();
        const randomString = generateSecureRandomString(9);
        sessionId = `session_${timestamp}_${randomString}`;
        setStorageItem('error_session_id', sessionId, 'session');
    }
    return sessionId;
}

function storeCriticalError(errorName, errorInfo) {
    try {
        const criticalErrors = JSON.parse(getStorageItem('critical_errors') || '[]');

        // Keep only last 10 critical errors
        if (criticalErrors.length >= 10) {
            criticalErrors.shift();
        }

        criticalErrors.push({
            error_name: errorName,
            timestamp: errorInfo.timestamp,
            page_url: errorInfo.page_url,
            message: errorInfo.message || errorInfo.reason,
            stack: errorInfo.stack
        });

        setStorageItem('critical_errors', JSON.stringify(criticalErrors));
    } catch (error) {
        console.error('❌ Error storing critical error:', error);
    }
}

// Safe storage functions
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

/**
 * Log a breadcrumb for debugging (client-side only)
 * @param {string} message - Breadcrumb message
 * @param {string} category - Category (user, navigation, debug, etc.)
 * @param {Object} data - Additional data
 */
const logBreadcrumb = (message, category = 'info', data = {}) => {
    if (typeof window === 'undefined') return;

    try {
        const breadcrumb = {
            message,
            category,
            timestamp: new Date().toISOString(),
            page_url: getSafePageUrl(),
            ...data
        };

        // Store breadcrumbs locally
        const breadcrumbs = JSON.parse(getStorageItem('breadcrumbs', 'session') || '[]');

        // Keep only last 50 breadcrumbs
        if (breadcrumbs.length >= 50) {
            breadcrumbs.shift();
        }

        breadcrumbs.push(breadcrumb);
        setStorageItem('breadcrumbs', JSON.stringify(breadcrumbs), 'session');

        // Log to analytics for important breadcrumbs
        if (['error', 'user', 'conversion'].includes(category)) {
            logAnalyticsEvent('breadcrumb', {
                breadcrumb_message: message,
                breadcrumb_category: category,
                ...data
            });
        }

        // Development logging
        if (process.env.NODE_ENV === 'development') {

        }

    } catch (error) {
        console.error('❌ Error logging breadcrumb:', error);
    }
};

/**
 * Record an API error (client-side only)
 * @param {string} endpoint - API endpoint
 * @param {number} statusCode - HTTP status code
 * @param {string} errorMessage - Error message
 * @param {Object} requestData - Request data
 */
const recordAPIError = (endpoint, statusCode, errorMessage, requestData = {}) => {
    if (typeof window === 'undefined') return;

    try {
        const apiErrorInfo = {
            endpoint,
            status_code: statusCode,
            error_message: errorMessage,
            request_method: requestData.method || 'unknown',
            request_data: requestData.data ? JSON.stringify(requestData.data).substring(0, 500) : '',
            timestamp: new Date().toISOString(),
            page_url: getSafePageUrl(),
        };

        // Log to analytics
        logAnalyticsEvent('api_error', apiErrorInfo);

        // Also record as general error
        recordError(`api_error_${statusCode}`, apiErrorInfo, false);

        // Development logging
        if (process.env.NODE_ENV === 'development') {
            console.error(`🌐 API Error: ${endpoint} (${statusCode})`, apiErrorInfo);
        }

    } catch (error) {
        console.error('❌ Error recording API error:', error);
    }
};

// Export functions
export {
    recordError,
    recordNonFatalError,
    recordFatalError,
    setErrorAttributes,
    setErrorUserId,
    logBreadcrumb,
    recordAPIError
};
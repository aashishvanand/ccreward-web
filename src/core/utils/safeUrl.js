/**
 * URLs safe to send to analytics and error reporting: origin + path only.
 * Query strings and fragments can carry secrets (email-link oobCode,
 * checkout session ids), so they are never reported.
 */
export const getSafePageUrl = () => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${window.location.pathname}`;
};

export const getSafeReferrer = () => {
    if (typeof document === 'undefined' || !document.referrer) return 'direct';
    try {
        const url = new URL(document.referrer);
        return `${url.origin}${url.pathname}`;
    } catch {
        return 'unknown';
    }
};

/** The same rule for any other URL, such as a requested resource. */
export const stripUrlQuery = (url) => String(url).split(/[?#]/, 1)[0];

/**
 * Returns the URL as a string if it parses, uses https and (when allowedHosts
 * is given) its hostname is one of them; otherwise null. Use it before
 * navigating to a URL that came from an API or a remote JSON file.
 */
export const toSafeHttpsUrl = (value, allowedHosts) => {
    if (typeof value !== 'string' || !value) return null;
    try {
        const url = new URL(value);
        if (url.protocol !== 'https:') return null;
        if (allowedHosts && !allowedHosts.includes(url.hostname)) return null;
        return url.href;
    } catch {
        return null;
    }
};

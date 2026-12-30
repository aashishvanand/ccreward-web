// Search crawlers and link-preview fetchers. They must get the full page
// content: no app-download screen, no region picker.
const CRAWLER_UA = /bot|crawl|spider|slurp|mediapartners|google-inspectiontool|lighthouse|facebookexternalhit|embedly|whatsapp/i;

export const isCrawler = () =>
    typeof navigator !== "undefined" && CRAWLER_UA.test(navigator.userAgent || "");

export const detectDevice = () => {
    // Crawlers (Googlebot crawls as a smartphone) get the full desktop page,
    // not the mobile app-download screen.
    if (typeof window === "undefined" || isCrawler()) {
        return { isMobile: false, isAndroid: false, isIOS: false, isTablet: false };
    }

    const userAgent =
        window.navigator.userAgent || window.navigator.vendor || window.opera;
    const ua = userAgent.toLowerCase();

    const isAndroid = /android/.test(ua);
    const isIOS = /iphone|ipad|ipod/.test(ua);
    const isMobile =
        /iphone|ipad|ipod|android|blackberry|windows phone/.test(ua);
    const isTablet = /ipad/.test(ua) || (isAndroid && !/mobile/.test(ua));

    return {
        isMobile,
        isAndroid,
        isIOS,
        isTablet,
    };
};

// Single source for the store links. The App Store link has no country code,
// so Apple opens the visitor's own storefront (India, Singapore, ...).
export const APP_STORE_URL = "https://apps.apple.com/app/ccreward/id6736835206";
export const PLAY_STORE_URL =
    "https://play.google.com/store/apps/details?id=app.ccreward";

// Where people change or cancel a subscription bought in each store
export const APP_STORE_SUBSCRIPTIONS_URL = "https://apps.apple.com/account/subscriptions";
export const getPlaySubscriptionUrl = (productId) =>
    "https://play.google.com/store/account/subscriptions"
    + (productId ? `?${new URLSearchParams({ sku: productId, package: "app.ccreward" })}` : "");

export const getAppStoreUrl = () => APP_STORE_URL;
export const getPlayStoreUrl = () => PLAY_STORE_URL;

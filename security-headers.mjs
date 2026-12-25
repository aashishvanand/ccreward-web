/**
 * Single source of truth for security headers.
 *
 * - next.config.mjs imports `securityHeaders` for pages rendered by the Worker.
 * - scripts/generate-headers.js writes the same headers into the generated block
 *   of public/_headers, which Cloudflare applies to static assets (turnstile.html,
 *   /scripts/*, images). Run `npm run generate:headers` after editing this file.
 */

const CSP_DIRECTIVES = {
    'default-src': ["'self'"],
    // 'unsafe-inline' is required because the vinext/Cloudflare runtime injects
    // inline bootstrap scripts with a framework-generated nonce, and
    // public/turnstile.html has an inline script. We cannot use 'strict-dynamic':
    //  1. It disables all host-based allowlists ('self', explicit origins)
    //  2. The framework nonce causes browsers to ignore 'unsafe-inline'
    //  3. Static <script src="..."> tags (e.g. /scripts/*.js) get blocked
    // Once vinext exposes nonce propagation to userland, switch to a nonce-based CSP.
    'script-src': [
        "'self'",
        "'unsafe-inline'",
        'https://www.googletagmanager.com',
        'https://www.clarity.ms',
        // Clarity's loader (www) fetches the recorder itself from scripts.clarity.ms
        'https://scripts.clarity.ms',
        // This project's Firebase auth domain only — not every *.firebaseapp.com project
        'https://ccreward-7cf93.firebaseapp.com',
        'https://accounts.google.com',
        'https://apis.google.com',
        'https://challenges.cloudflare.com',
        'https://checkout.razorpay.com',
    ],
    'connect-src': [
        "'self'",
        'https://*.ccreward.app',
        // The Firebase JS SDK endpoints this app actually uses: Auth (identitytoolkit,
        // securetoken), App Check installs, Performance (its settings come from
        // firebaseremoteconfig, uploads go to firebaselogging-pa), and the Firebase
        // REST host — instead of every *.googleapis.com project.
        'https://identitytoolkit.googleapis.com',
        'https://securetoken.googleapis.com',
        'https://firebaseinstallations.googleapis.com',
        'https://firebaselogging.googleapis.com',
        'https://firebaselogging-pa.googleapis.com',
        'https://firebaseremoteconfig.googleapis.com',
        'https://firebase.googleapis.com',
        // Crashlytics for web: telemetry export and remote config.
        'https://clienttelemetry.googleapis.com',
        'https://firebasetelemetry.googleapis.com',
        'https://*.clarity.ms',
        'https://c.bing.com',
        'https://*.google-analytics.com',
        'https://*.analytics.google.com',
        'https://*.googletagmanager.com',
        // GA4 with Google signals sends hits to www.google.com/g/collect
        'https://www.google.com',
        'https://accounts.google.com',
        'https://react-tweet.vercel.app',
        'https://challenges.cloudflare.com',
        'https://api.razorpay.com',
        'https://lumberjack.razorpay.com',
    ],
    'img-src': [
        "'self'",
        'data:',
        'blob:',
        'https://imagedelivery.net',
        'https://files.ccreward.app',
        'https://firebasestorage.googleapis.com',
        'https://lh3.googleusercontent.com',
        'https://pbs.twimg.com',
        'https://img.youtube.com',
        'https://*.clarity.ms',
        'https://c.bing.com',
        'https://*.google-analytics.com',
        'https://www.googletagmanager.com',
        // Google signals' audience pixel (www.google.com/ads/ga-audiences)
        'https://www.google.com',
        'https://*.razorpay.com',
    ],
    'style-src': [
        "'self'",
        "'unsafe-inline'",
        'https://fonts.googleapis.com',
        'https://accounts.google.com',
        'https://checkout.razorpay.com',
    ],
    'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
    'frame-src': [
        "'self'",
        'https://www.youtube.com',
        'https://www.youtube-nocookie.com',
        'https://accounts.google.com',
        // This project's auth-domain iframe only (Firebase sign-in popups)
        'https://ccreward-7cf93.firebaseapp.com',
        'https://challenges.cloudflare.com',
        'https://api.razorpay.com',
        'https://checkout.razorpay.com',
    ],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'self'"],
    // Rewrite any leftover http:// subresource requests to https
    'upgrade-insecure-requests': [],
};

export const contentSecurityPolicy = Object.entries(CSP_DIRECTIVES)
    .map(([directive, sources]) =>
        sources.length ? `${directive} ${sources.join(' ')}` : directive
    )
    .join('; ');

export const securityHeaders = [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
    // Keeps Google/Apple sign-in popups working while cutting window.opener for other origins.
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
    { key: 'X-XSS-Protection', value: '0' },
];

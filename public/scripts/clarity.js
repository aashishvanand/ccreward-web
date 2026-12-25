// Microsoft Clarity loader.
//
// Gated by the analytics consent choice (opt-out): when the visitor declined,
// nothing loads — no Clarity script, no session, no network request to
// clarity.ms. A decline made on this page is also on window.__analyticsConsent
// (set by core/services/consent.js), so it holds when storage is blocked. A
// decline after Clarity started stops it there (consent.js).
//
// Never loads on /verify-email, or on any page whose URL has a Firebase email-action
// code (oobCode): Clarity records the full URL, query string included. The path is
// checked too because the page removes the code from its URL, often before this runs.
(function (c, l, a, r, i, t, y) {
    if (c.__analyticsConsent === "denied") return;
    if (/^\/verify-email\/?$/.test(c.location.pathname)) return;
    if (/[?&]oobCode=/.test(c.location.search)) return;
    try {
        if (localStorage.getItem("analytics-consent") === "denied") return;
    } catch (e) { /* storage blocked and no choice on this page: undecided, so load */ }
    c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments) };
    t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i;
    y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
})(window, document, "clarity", "script", "ngsrwjccm4");

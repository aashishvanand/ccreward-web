// Microsoft Clarity loader.
//
// Gated by the analytics consent choice (opt-in): nothing loads until the visitor
// accepts — no Clarity script, no session, no network request to clarity.ms. A
// choice made on this page is also on window.__analyticsConsent (set by
// core/services/consent.js), so it holds when storage is blocked. Accepting in the
// banner loads it right away; a decline after Clarity started stops it (consent.js).
//
// Never loads on /verify-email, or on any page whose URL has a Firebase email-action
// code (oobCode): Clarity records the full URL, query string included. The path is
// checked too because the page removes the code from its URL, often before this runs.
(function (c, l, a, r, i, t, y) {
    function choice() {
        try {
            var stored = localStorage.getItem("analytics-consent");
            if (stored) return stored;
        } catch (e) { /* storage blocked: use this page's choice */ }
        return c.__analyticsConsent;
    }
    function load() {
        if (choice() !== "granted") return;
        if (/^\/verify-email\/?$/.test(c.location.pathname)) return;
        if (/[?&]oobCode=/.test(c.location.search)) return;
        if (c[a]) {
            // Stopped earlier on this page: start it again, with cookies. Does nothing while
            // it's running. consent(true) alone doesn't restart a stopped Clarity, but without it
            // Clarity still counts consent as denied, and a later decline leaves its cookies.
            c[a]("start", { track: true });
            c[a]("consent", true);
            return;
        }
        c[a] = function () { (c[a].q = c[a].q || []).push(arguments) };
        t = l.createElement(r); t.async = 1; t.src = "https://www.clarity.ms/tag/" + i;
        y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
    }
    load();
    c.addEventListener("analytics-consent-change", load);
})(window, document, "clarity", "script", "ngsrwjccm4");

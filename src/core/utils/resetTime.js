/**
 * The exact time a daily limit resets, in the visitor's own time zone, for copy like
 * "They reset at 5:30 AM on Tue, 22 Dec". The server sends the time (ISO 8601); the day
 * is always included so the copy never has to say "midnight" or "tomorrow".
 * Returns null when there is no valid time.
 */
export const formatResetTime = (resetAt, locale) => {
    if (!resetAt) return null;
    const date = new Date(resetAt);
    if (Number.isNaN(date.getTime())) return null;
    try {
        const time = date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
        const day = date.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
        return `${time} on ${day}`;
    } catch {
        return date.toISOString();
    }
};

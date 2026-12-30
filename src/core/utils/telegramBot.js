// The Telegram bot (ccreward-telegram) signs in to ccreward as an OAuth app, like ChatGPT or Claude,
// so it's connected and disconnected through the same grants.

export const TELEGRAM_BOT_URL = 'https://t.me/ccrewardapp_bot';

// Asks for sign-in straight away, or says they're already signed in
export const TELEGRAM_BOT_LOGIN_URL = `${TELEGRAM_BOT_URL}?start=login`;

// Only our bot can receive sign-ins on this host. A client's name proves nothing: anyone can pick one.
const TELEGRAM_BOT_HOST = 'tg.ccreward.app';

export const isTelegramBotGrant = (grant) => Boolean(grant.redirectHosts?.includes(TELEGRAM_BOT_HOST));

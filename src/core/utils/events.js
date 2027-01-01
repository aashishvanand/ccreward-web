const cardUpdateEvent = new Event('cardUpdate');

export const notifyCardUpdate = () => {
    window.dispatchEvent(cardUpdateEvent);
};

export const onCardUpdate = (callback) => {
    window.addEventListener('cardUpdate', callback);
    return () => window.removeEventListener('cardUpdate', callback);
};

// An OAuth app was disconnected, from the account menu or the Connected apps page. Passes the grant's id.
export const notifyAppDisconnected = (grantId) => {
    window.dispatchEvent(new CustomEvent('appDisconnected', { detail: grantId }));
};

export const onAppDisconnected = (callback) => {
    const listener = (event) => callback(event.detail);
    window.addEventListener('appDisconnected', listener);
    return () => window.removeEventListener('appDisconnected', listener);
};

// A Telegram bot sign-in started here has gone through. Passes { uid, grants }.
export const notifyTelegramBotConnected = (detail) => {
    window.dispatchEvent(new CustomEvent('telegramBotConnected', { detail }));
};

export const onTelegramBotConnected = (callback) => {
    const listener = (event) => callback(event.detail);
    window.addEventListener('telegramBotConnected', listener);
    return () => window.removeEventListener('telegramBotConnected', listener);
};

// Checking for that sign-in has stopped without finding it
export const notifyTelegramBotWaitEnded = () => {
    window.dispatchEvent(new Event('telegramBotWaitEnded'));
};

export const onTelegramBotWaitEnded = (callback) => {
    window.addEventListener('telegramBotWaitEnded', callback);
    return () => window.removeEventListener('telegramBotWaitEnded', callback);
};

// The server or Firebase no longer accepts this account's sign-in, even after renewing it. Passes its uid.
export const notifySessionExpired = (uid) => {
    window.dispatchEvent(new CustomEvent('sessionExpired', { detail: uid }));
};

export const onSessionExpired = (callback) => {
    const listener = (event) => callback(event.detail);
    window.addEventListener('sessionExpired', listener);
    return () => window.removeEventListener('sessionExpired', listener);
};

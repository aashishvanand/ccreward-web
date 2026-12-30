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


// The server or Firebase no longer accepts this sign-in, even after renewing it
export const notifySessionExpired = () => {
    window.dispatchEvent(new Event('sessionExpired'));
};

export const onSessionExpired = (callback) => {
    window.addEventListener('sessionExpired', callback);
    return () => window.removeEventListener('sessionExpired', callback);
};

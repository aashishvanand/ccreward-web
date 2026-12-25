// Shared fetch of the signed-in user's card portfolio.
//
// Header (badge count) and LandingPage (redirect check) both need
// /v4/user/cards on the same page load; without this cache they each make
// the request. The cached result is dropped whenever cards change anywhere
// (notifyCardUpdate, dispatched by MyCardsPage after add/update/delete).
import { getUserCards } from './api';
import { onCardUpdate } from '@/core/utils/events';

// Cache keyed by uid and region, so switching either never reuses a result.
let cache = null; // { key, cards, promise }

const fetchAndCache = (key, country) => {
    const promise = getUserCards(country)
        .then((cards) => {
            if (cache?.promise === promise) cache.cards = cards;
            return cards;
        })
        .catch((error) => {
            // Drop the failed attempt so a retry can hit the network again.
            if (cache?.promise === promise) cache.promise = null;
            throw error;
        });
    cache = { key, cards: null, promise };
    return promise;
};

/**
 * The user's cards, shared per uid and region: concurrent callers get one in-flight
 * request, later callers the cached result until it's invalidated.
 * @param {string} uid the signed-in user's Firebase uid
 * @param {string} region the selected region, e.g. "IN"
 */
export const getUserCardsShared = (uid, region) => {
    if (!uid || !region) return Promise.resolve([]);
    const country = region.toLowerCase();
    const key = `${uid}|${country}`;
    if (cache?.key !== key) {
        return fetchAndCache(key, country);
    }
    if (cache.cards) return Promise.resolve(cache.cards);
    if (!cache.promise) return fetchAndCache(key, country);
    return cache.promise;
};

/** Drop the cached result; the next getUserCardsShared fetches again. */
export const invalidateUserCards = () => {
    cache = null;
};

// Card mutations dispatch this event, so the cache never serves stale cards.
if (typeof window !== 'undefined') {
    onCardUpdate(invalidateUserCards);
}

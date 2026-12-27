/**
 * Points balances the user types in for their own cards, kept only in this browser: the apps keep
 * theirs on the device too. Removed on sign-out (AuthContext).
 */
import { removeItemsWithPrefix, safeGetItem, safeSetItem } from './storage';

const PREFIX = 'pointsBalances_';
const storageKey = (uid, region) => `${PREFIX}${uid}_${region}`;

/** { [card id]: points } for this account and country. */
export const loadPointsBalances = (uid, region) => {
    try {
        const saved = JSON.parse(safeGetItem(storageKey(uid, region)) || '{}');
        return Object.fromEntries(
            Object.entries(saved ?? {}).filter(([, points]) => Number.isFinite(points) && points >= 0)
        );
    } catch {
        return {};
    }
};

/**
 * Save one card's balance (undefined removes it) and return them all. Starts from what is stored,
 * so a change made in another tab is kept.
 */
export const savePointsBalance = (uid, region, cardId, points) => {
    const { [cardId]: _old, ...others } = loadPointsBalances(uid, region);
    const balances = points === undefined ? others : { ...others, [cardId]: points };
    safeSetItem(storageKey(uid, region), JSON.stringify(balances));
    return balances;
};

export const clearPointsBalances = () => removeItemsWithPrefix(PREFIX);

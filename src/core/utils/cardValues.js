/**
 * A number the user types in for each of their cards, kept only in this browser by account and
 * country. Each kind is removed on sign-out (AuthContext).
 */
import { removeItemsWithPrefix, safeGetItem, safeSetItem } from './storage';

export const cardId = ({ bank, cardName }) => `${bank}_${cardName}`;

export const createCardValues = (prefix, isValid) => {
    const storageKey = (uid, region) => `${prefix}${uid}_${region}`;

    /** { [card id]: number } for this account and country. */
    const load = (uid, region) => {
        try {
            const saved = JSON.parse(safeGetItem(storageKey(uid, region)) || '{}');
            return Object.fromEntries(Object.entries(saved ?? {}).filter(([, value]) => isValid(value)));
        } catch {
            return {};
        }
    };

    /**
     * Save one card's number (undefined removes it) and return them all. Starts from what is
     * stored, so a change made in another tab is kept.
     */
    const save = (uid, region, id, value) => {
        const { [id]: _old, ...others } = load(uid, region);
        const values = value === undefined ? others : { ...others, [id]: value };
        safeSetItem(storageKey(uid, region), JSON.stringify(values));
        return values;
    };

    return { load, save, clear: () => removeItemsWithPrefix(prefix) };
};

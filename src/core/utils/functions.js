// Small local helpers replacing the two lodash functions this app used
// (debounce, groupBy). Plain data in, plain data out — no `this`
// binding, no options; add options back only if a caller ever needs them.

/**
 * Debounce: run `fn` with the last arguments once `wait` ms have passed
 * without another call. `debounced.cancel()` drops a pending call (used on
 * unmount / resize-handler teardown).
 */
export function debounce(fn, wait = 0) {
    let timer = null;

    const debounced = (...args) => {
        if (timer !== null) clearTimeout(timer);
        timer = setTimeout(() => {
            timer = null;
            fn(...args);
        }, wait);
    };

    debounced.cancel = () => {
        if (timer !== null) {
            clearTimeout(timer);
            timer = null;
        }
    };

    return debounced;
}

/**
 * Group items by a key: `getKey` is a function (like lodash's iteratee) or
 * a property name.
 */
export function groupBy(list, getKey) {
    const result = {};
    for (const item of list) {
        const key = typeof getKey === 'function' ? getKey(item) : item?.[getKey];
        (result[key] ??= []).push(item);
    }
    return result;
}

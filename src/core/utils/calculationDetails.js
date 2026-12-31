/**
 * The details a result was calculated with, against the ones in the form now. Shared by the
 * Calculator and Best Card, which keep an earlier result on screen while the form changes.
 */
import { formatMoney, groupAmount } from './currency';

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isEmpty = (value) => value === null || value === undefined || value === '';

/** Same text for the same answers, whatever order they were given in. An empty answer is no answer. */
const answersKey = (answers) => {
    const sorted = (value) =>
        isObject(value)
            ? Object.keys(value).filter((key) => !isEmpty(value[key])).sort().map((key) => [key, sorted(value[key])])
            : value;
    return JSON.stringify(sorted(answers ?? {}));
};

const CHANGE_LABELS = {
    card: 'the card',
    cards: 'your cards',
    merchant: 'the merchant',
    amount: 'the amount',
    answers: 'your answers',
};

/**
 * Which details changed since the result: keys of CHANGE_LABELS, empty when it still holds.
 * before, now: { bank, card } or { cards }, with { mcc, amount, currency, answers }
 */
export const calculationChanges = (before, now) =>
    [
        (before.bank !== now.bank || before.card !== now.card) && 'card',
        JSON.stringify(before.cards) !== JSON.stringify(now.cards) && 'cards',
        before.mcc !== now.mcc && 'merchant',
        (before.amount !== now.amount || before.currency !== now.currency) && 'amount',
        answersKey(before.answers) !== answersKey(now.answers) && 'answers',
    ].filter(Boolean);

/** "You changed the amount to ₹10,000. This result is still for ₹5,000." */
export const outdatedMessage = (changes, before, now) => {
    if (changes.length === 1 && changes[0] === 'amount' && now.amount > 0) {
        return `You changed the amount to ${formatMoney(now.amount, now.currency)}. This result is still for ${formatMoney(before.amount, before.currency)}.`;
    }
    const changed = new Intl.ListFormat('en', { type: 'conjunction' }).format(
        changes.map((change) => CHANGE_LABELS[change])
    );
    return `You changed ${changed}. This result still uses the old details.`;
};

/** "For ₹5,000 at 5812 · Restaurants". merchant: { mcc, name } or null */
export const spendSummary = ({ amount, currency }, merchant) =>
    `For ${formatMoney(amount, currency)}${merchant ? ` at ${merchant.mcc} · ${merchant.name}` : ''}`;

/**
 * Whether the headline ("100 points - Worth ₹1,250.00") already gives this amount of money: a number
 * right after a currency symbol or code ("S$", "RM", "AED "), so not a count of points.
 */
const mentionsMoney = (text, amount) => {
    const sums = (text ?? '').replace(/(\d),(?=\d)/g, '$1').matchAll(/(?:\p{Sc}|\b(?:[A-Z]{3}|RM|Rs\.?))\s*(\d+(?:\.\d+)?)/gu);
    return [...sums].some(([, number]) => Number(number) === Number(amount.toFixed(2)));
};

const CAP_PERIODS = {
    transaction: 'per transaction',
    daily: 'per day',
    monthly: 'per month',
    statement: 'per statement',
    quarterly: 'per quarter',
    annual: 'per year',
    cardYear: 'per card year',
};

/** "monthly" -> "per month", "first90Days" -> "in the first 90 days", '' when not known */
const capPeriod = (period) => {
    const [, count, unit] = /^first(\d+)(Days|Months)$/.exec(period ?? '') ?? [];
    return count ? `in the first ${count} ${unit.toLowerCase()}` : (CAP_PERIODS[period] ?? '');
};

/** A reward in its unit: "₹1,00,000", "1,000 points" */
const formatReward = (value, unit, currency) =>
    unit === 'cashback'
        ? formatMoney(value.toFixed(2).replace(/\.00$/, ''), currency)
        : `${groupAmount(Number(value.toFixed(2)), currency)} ${unit}`;

/**
 * One of the caps the server says this result counts towards. The limit is the card's full one: what
 * was already earned in the period isn't known. The server's category names are internal ("offline",
 * "Accelerated"), so they aren't shown.
 */
const capRow = ({ scope, unit, limit, period, appliesTo }, currency) => {
    const amount =
        unit === 'spend'
            ? `Bonus on the first ${formatMoney(limit, currency)}`
            : `${formatReward(limit, unit, currency)}${appliesTo === 'bonus' ? ' of bonus' : ''}`;
    return {
        label: scope === 'category' ? 'Category cap' : 'Card cap',
        value: `${amount} ${capPeriod(period)}`.trim(),
    };
};

/**
 * Whether the result goes past one of its caps: the server returns the caps without applying them.
 * amount: the spend, in the card's currency
 */
export const isAboveCap = (result, amount) =>
    (result.appliedCaps ?? []).some(({ scope, category, unit, limit, appliesTo }) => {
        if (unit === 'spend') return amount > limit;
        // A category cap can cover only a part of the reward
        if (scope === 'category' && result.capParts?.length) {
            const capped = result.capParts.filter(({ caps }) => caps?.includes(category));
            return capped.reduce((sum, part) => sum + part.amount, 0) > limit;
        }
        // Without a bonus figure (undefined) this is false: how much of the reward is bonus isn't known
        return (appliesTo === 'bonus' ? result.bonusReward : result[unit]) > limit;
    });

/** "2026-12-31" as a date where the visitor is, or null. new Date(text) would read it as UTC. */
const formatDay = (text) => {
    const [, year, month, day] = (/^(\d{4})-(\d{2})-(\d{2})$/.exec(text ?? '') ?? []).map(Number);
    const date = new Date(year, month - 1, day);
    // An impossible date rolls over: February 30 would become March 2. Without a match it's NaN.
    if (date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return date.toLocaleDateString(undefined, { dateStyle: 'medium' });
};

/**
 * The lines under a result: base earn, bonus, worth, caps and when the rates last changed, as [{ label, value }]. A line is left out
 * when the server didn't send its figure. currency: the card's own, which its rewards are in.
 */
export const rewardDetails = (result, currency) => {
    const rows = [];
    const money = (amount) => formatMoney(amount.toFixed(2), currency);

    // bonusReward is the part above the base rate. It names no unit, so it's clear only when the
    // card earned one kind of reward. Without a bonus, the headline already says it all.
    const units = ['points', 'miles', 'cashback'].filter((unit) => result[unit] > 0);
    const [unit] = units;
    const bonus = result.bonusReward;
    if (units.length === 1 && bonus > 0 && bonus < result[unit]) {
        const amount = (value) =>
            unit === 'cashback' ? money(value) : `${groupAmount(Number(value.toFixed(2)), currency)} ${unit}`;
        rows.push(
            { label: 'Base earn', value: amount(result[unit] - bonus) },
            { label: 'Bonus', value: amount(bonus) }
        );
    }

    const worth = result.cashbackValue?.cashValue;
    if (worth > 0 && !(result.cashback > 0) && !mentionsMoney(result.rewardText, worth)) {
        rows.push({ label: 'Worth', value: `About ${money(worth)}` });
    }

    rows.push(...(result.appliedCaps ?? []).map((cap) => capRow(cap, currency)));

    // When the card's rates last changed. Not a check that they are right today.
    const ratesUpdated = formatDay(result.ratesUpdated);
    if (ratesUpdated) rows.push({ label: 'Rates updated', value: ratesUpdated });
    return rows;
};

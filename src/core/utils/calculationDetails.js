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

/** Whether the headline ("100 points - Worth ₹1,250.00") already gives this amount. */
const mentionsAmount = (text, amount) => {
    const numbers = (text ?? '').replace(/(\d),(?=\d)/g, '$1').match(/\d+(?:\.\d+)?/g) ?? [];
    return numbers.some((number) => Number(number) === Number(amount.toFixed(2)));
};

/**
 * The lines under a result: base earn, bonus and worth, as [{ label, value }]. A line is left out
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
    if (worth > 0 && !(result.cashback > 0) && !mentionsAmount(result.rewardText, worth)) {
        rows.push({ label: 'Worth', value: `About ${money(worth)}` });
    }
    return rows;
};

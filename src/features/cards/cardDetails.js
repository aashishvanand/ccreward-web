/**
 * The optional details of a saved card, as the dialog edits them (text) and as the API and the
 * apps store them. A field nobody touched goes back exactly as it came, even when this form
 * couldn't have produced it.
 */

// How both apps store the month in "member since": "March, 2023". Not shown, so never translated.
export const MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

const FIRST_YEAR = 1990;

const monthNames = (locale) => {
    try {
        const format = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
        return MONTHS.map((_, month) => format.format(Date.UTC(2020, month, 1)).toLowerCase());
    } catch {
        return []; // Some browsers list tags Intl refuses, e.g. "en-US@posix"
    }
};

/**
 * { month: "1".."12" or "", year: "2023" or "" } from "March, 2023". The iOS app writes the month
 * in the phone's language, so the browser's languages are tried after English.
 */
export const parseSince = (since, languages = globalThis.navigator?.languages ?? []) => {
    const [name = '', yearText = ''] = String(since ?? '').split(',').map((part) => part.trim());
    const year = /^\d{4}$/.test(yearText) ? yearText : '';
    let index = MONTHS.findIndex((month) => month.toLowerCase() === name.toLowerCase());
    for (const language of languages) {
        if (index >= 0 || !name) break;
        index = monthNames(language).indexOf(name.toLowerCase());
    }
    return { month: index >= 0 ? String(index + 1) : '', year };
};

/** Years to pick from, newest first, with the saved one even if it's older. */
export const sinceYears = (savedYear, today = new Date()) => {
    const years = [];
    for (let year = today.getFullYear(); year >= FIRST_YEAR; year -= 1) years.push(String(year));
    if (savedYear && !years.includes(savedYear)) years.push(savedYear);
    return years;
};

/** The form's values for a saved card. */
export const detailsToForm = (card) => {
    const { month, year } = parseSince(card?.since);
    return {
        lastFourDigits: card?.lastFourDigits ?? '',
        // 0 means "not set" in older app builds
        billingDate: card?.billingDate ? String(card.billingDate) : '',
        limit: card?.limit ? String(card.limit) : '',
        sinceMonth: month,
        sinceYear: year,
        noAnnualFee: card?.noAnnualFee === true,
    };
};

const sinceChanged = (form, saved) =>
    form.sinceMonth !== saved.sinceMonth || form.sinceYear !== saved.sinceYear;

// "1,50,000" and "150 000" are how people write a limit
const limitText = (value) => value.replace(/[,\s]/g, '');

/** { field: message } for the changed fields that can't be saved. */
export const detailErrors = (form, card, today = new Date()) => {
    const saved = detailsToForm(card);
    const errors = {};
    const lastFour = form.lastFourDigits.trim();
    const day = form.billingDate.trim();
    const limit = limitText(form.limit);

    if (form.lastFourDigits !== saved.lastFourDigits && lastFour && !/^\d{4}$/.test(lastFour)) {
        errors.lastFourDigits = 'Enter exactly 4 digits, or leave this empty.';
    }
    if (form.billingDate !== saved.billingDate && day && !(/^\d{1,2}$/.test(day) && Number(day) >= 1 && Number(day) <= 31)) {
        errors.billingDate = 'Enter a day from 1 to 31, or leave this empty.';
    }
    if (form.limit !== saved.limit && limit && !(/^\d{1,12}(\.\d{1,2})?$/.test(limit) && Number(limit) > 0)) {
        errors.limit = 'Enter an amount above 0, or leave this empty.';
    }
    if (sinceChanged(form, saved)) {
        if (form.sinceMonth && !form.sinceYear) errors.sinceYear = 'Pick a year too, or clear the month.';
        else if (form.sinceYear && !form.sinceMonth) errors.sinceMonth = 'Pick a month too, or clear the year.';
        else if (
            form.sinceMonth
            && Number(form.sinceYear) * 12 + Number(form.sinceMonth) > today.getFullYear() * 12 + today.getMonth() + 1
        ) {
            errors.sinceMonth = 'This month is in the future.';
        }
    }
    return errors;
};

const DETAIL_FIELDS = ['network', 'lastFourDigits', 'billingDate', 'limit', 'since', 'noAnnualFee'];

/** { field: value } for the details that differ between two versions of a card. A cleared one is null. */
export const changedDetails = (before, after) => Object.fromEntries(
    DETAIL_FIELDS
        .map((field) => [field, before[field] ?? null, after[field] ?? null])
        .filter(([, old, now]) => old !== now)
        .map(([field, , now]) => [field, now])
);

/** The card with the form's details, ready to save. A cleared field is null. */
export const applyDetails = (card, form) => {
    const saved = detailsToForm(card);
    const updated = { ...card };
    if (form.lastFourDigits !== saved.lastFourDigits) updated.lastFourDigits = form.lastFourDigits.trim() || null;
    if (form.billingDate !== saved.billingDate) updated.billingDate = Number(form.billingDate.trim()) || null;
    if (form.limit !== saved.limit) updated.limit = Number(limitText(form.limit)) || null;
    if (sinceChanged(form, saved)) {
        updated.since = form.sinceMonth ? `${MONTHS[Number(form.sinceMonth) - 1]}, ${form.sinceYear}` : null;
    }
    if (form.noAnnualFee !== saved.noAnnualFee) updated.noAnnualFee = form.noAnnualFee;
    return updated;
};

/**
 * What a payment QR says about the merchant: UPI links (India) and EMVCo codes (Singapore, and
 * Bharat QR in India). Follows the apps' UPIPayload and EMVCoPayload. The payment address and
 * references are left out on purpose, so nothing on the page can pass them on.
 */

// ISO 4217 numbers, which EMVCo uses instead of letters
const CURRENCY_BY_NUMBER = new Map([['356', 'INR'], ['702', 'SGD'], ['840', 'USD'], ['978', 'EUR'], ['826', 'GBP']]);

/** EMVCo fields: 2 digits of tag, 2 of length, then the value, repeated. */
const parseTags = (text) => {
    const tags = {};
    let at = 0;
    while (at + 4 <= text.length) {
        const length = text.slice(at + 2, at + 4);
        // Digits only: "-4" would never move forward
        if (!/^\d{2}$/.test(length)) break;
        const end = at + 4 + Number(length);
        if (end > text.length) break;
        tags[text.slice(at, at + 2)] = text.slice(at + 4, end);
        at = end;
    }
    return tags;
};

// "***" asks the payer to fill the field in
const present = (value) => {
    const text = value?.trim();
    return text && text !== '***' ? text : null;
};

const toAmount = (value) => {
    const text = present(value);
    return text && /^\d+(\.\d*)?$/.test(text) && Number(text) > 0 ? Number(text) : null;
};

// 0000 marks a personal code
const toMcc = (value) => (/^\d{4}$/.test(value?.trim() ?? '') && value.trim() !== '0000' ? value.trim() : null);

/**
 * { name, mcc, amount, currency, country } with null for what the code doesn't say, or null when
 * the text isn't a payment code. mcc is null for a personal code too.
 */
export const parsePaymentQr = (text) => {
    if (text.startsWith('000201')) {
        const tags = parseTags(text);
        return {
            name: present(tags['59']),
            mcc: toMcc(tags['52']),
            amount: toAmount(tags['54']),
            currency: CURRENCY_BY_NUMBER.get(tags['53']) ?? null,
            country: present(tags['58'])?.toUpperCase() ?? null,
        };
    }
    if (/^upi:\/\//i.test(text)) {
        const params = new URLSearchParams(text.slice(text.indexOf('?') + 1));
        return {
            name: present(params.get('pn')),
            mcc: toMcc(params.get('mc')),
            amount: toAmount(params.get('am')),
            currency: 'INR', // the only one UPI pays in
            country: 'IN',
        };
    }
    return null;
};

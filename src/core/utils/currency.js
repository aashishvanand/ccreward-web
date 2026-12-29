import { REGION_CONFIG } from '../config/regions';

// Supported currencies for the v4 API
export const SUPPORTED_CURRENCIES = [
    'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF', 'THB', 'MYR', 'INR', 'SGD',
];

// Map of currency codes to their display symbols
const CURRENCY_SYMBOLS = {
    USD: '$',
    EUR: '\u20AC',
    GBP: '\u00A3',
    JPY: '\u00A5',
    AUD: 'A$',
    CAD: 'C$',
    CHF: 'CHF',
    THB: '\u0E3F',
    MYR: 'RM',
    INR: '\u20B9',
    SGD: 'S$',
};

// Map of currency codes to their display names
const CURRENCY_NAMES = {
    USD: 'US Dollar',
    EUR: 'Euro',
    GBP: 'British Pound',
    JPY: 'Japanese Yen',
    AUD: 'Australian Dollar',
    CAD: 'Canadian Dollar',
    CHF: 'Swiss Franc',
    THB: 'Thai Baht',
    MYR: 'Malaysian Ringgit',
    INR: 'Indian Rupee',
    SGD: 'Singapore Dollar',
};

// Map region codes to their native currency
const REGION_NATIVE_CURRENCY = Object.fromEntries(
    Object.entries(REGION_CONFIG).map(([code, { currency }]) => [code, currency])
);

/**
 * Get the currency symbol for a region code or currency code.
 * Supports both region codes (IN, SG) and currency codes (INR, SGD, USD, etc.)
 */
export const getCurrencySymbol = (regionOrCurrency) => {
    // If it's a currency code, look up directly
    if (CURRENCY_SYMBOLS[regionOrCurrency]) {
        return CURRENCY_SYMBOLS[regionOrCurrency];
    }
    // If it's a region code, get the native currency first
    const nativeCurrency = REGION_NATIVE_CURRENCY[regionOrCurrency];
    if (nativeCurrency) {
        return CURRENCY_SYMBOLS[nativeCurrency];
    }
    return '$';
};

/**
 * Get the display name for a currency code.
 */
export const getCurrencyName = (currencyCode) => {
    return CURRENCY_NAMES[currencyCode] || currencyCode;
};

/**
 * Get the native currency code for a region.
 */
export const getNativeCurrency = (region) => {
    return REGION_NATIVE_CURRENCY[region] || 'INR';
};

/**
 * Check if a currency is the native currency for a given region.
 */
export const isNativeCurrency = (currency, region) => {
    return currency === getNativeCurrency(region);
};

/** Smallest amount the calculators take. */
export const isValidAmount = (amount) => Number(amount) >= 1;

/**
 * A plain amount ("100000", "1234.") with the commas people write: 1,00,000 for rupees, 100,000
 * for other currencies. Works on the text, so an unfinished "1234." stays as typed.
 */
export const groupAmount = (amount, currency) => {
    const [whole, ...decimals] = String(amount).split('.');
    const grouped = whole.replace(
        currency === 'INR' ? /(\d)(?=(\d\d)+\d$)/g : /(\d)(?=(\d{3})+$)/g,
        '$1,'
    );
    return [grouped, ...decimals].join('.');
};

/**
 * What was typed or pasted ("1,00,000", "₹5,000", "Rs. 500", "5,000 INR") as a plain amount.
 * null when it isn't one ("10k", "1.000.000"), so a wrong amount never gets in.
 */
export const parseAmountInput = (text) => {
    const amount = text
        .trim()
        .replace(new RegExp(`\\s*(${SUPPORTED_CURRENCIES.join('|')})$`, 'i'), '')
        .replace(/^[^\d.,-]+\.?(?=\s*[\d.,])/, '')
        .replace(/[,\s]/g, '');
    if (!/^\d*\.?\d*$/.test(amount)) return null;
    return amount.replace(/^0+(?=\d)/, '').replace(/^\./, '0.');
};

/** "₹1,00,000", "S$5,000", "CHF 250.5" */
export const formatMoney = (amount, currency) => {
    const symbol = getCurrencySymbol(currency);
    return `${symbol}${/[a-z]$/i.test(symbol) ? ' ' : ''}${groupAmount(amount, currency)}`;
};

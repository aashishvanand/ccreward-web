// Search phrases people use to find a tool like ccreward. Used for the keywords meta tag
// (Bing still reads it) and kept here so the home and region pages share one list.
// The visible copy and titles carry the main phrases; this list adds the variants.

const CORE_KEYWORDS = [
    'ccreward',
    'credit card reward calculator',
    'credit card rewards calculator',
    'credit card reward points calculator',
    'reward points calculator',
    'credit card cashback calculator',
    'credit card rewards optimizer',
    'best credit card for every purchase',
    'which credit card to use',
    'compare credit card rewards',
    'credit card comparison',
    'reward point value calculator',
    'points transfer calculator',
    'credit card points transfer partners',
    'air miles calculator',
    'MCC code lookup',
    'merchant category code',
];

const COUNTRY_KEYWORDS = {
    in: [
        'credit card reward calculator India',
        'credit card rewards calculator across banks India',
        'best credit card in India',
        'compare credit cards India',
        'credit card reward points value India',
        'HDFC reward points calculator',
        'SBI Card reward points calculator',
        'ICICI reward points calculator',
        'Axis Bank EDGE rewards calculator',
        'Amex Membership Rewards calculator',
        'MCC code India',
        'UPI credit card rewards',
        'AMEX', 'Axis Bank', 'AU Bank', 'BOB', 'HDFC', 'HSBC', 'ICICI', 'IDFC First', 'IndusInd',
        'Kotak', 'OneCard', 'RBL', 'SBI', 'Scapia', 'Standard Chartered', 'Yes Bank', 'Federal Bank',
        'Bandhan Bank', 'Canara Bank', 'PNB', 'Union Bank',
    ],
    sg: [
        'credit card rewards calculator Singapore',
        'best credit card Singapore',
        'miles card calculator Singapore',
        'compare credit cards Singapore',
        'MCC code Singapore',
        'DBS', 'OCBC', 'UOB', 'Citi', 'HSBC', 'Standard Chartered', 'Maybank', 'Amex', 'POSB',
        'CIMB', 'Trust Bank', 'GXS',
    ],
};

export const keywordsFor = (region) =>
    [...CORE_KEYWORDS, ...(COUNTRY_KEYWORDS[region] || [...COUNTRY_KEYWORDS.in, ...COUNTRY_KEYWORDS.sg])]
        .filter((k, i, all) => all.findIndex((x) => x.toLowerCase() === k.toLowerCase()) === i)
        .join(', ');

// Official profiles, for Organization.sameAs in JSON-LD
export const SAME_AS = [
    'https://apps.apple.com/app/ccreward/id6736835206',
    'https://play.google.com/store/apps/details?id=app.ccreward',
    'https://x.com/ccrewardapp',
    'https://www.instagram.com/ccrewardapp/',
    'https://github.com/aashishvanand/ccreward-web',
    'https://chatgpt.com/plugins/plugin_asdk_app_6af6b034bfdc819184116484ed9613a8',
    'https://claude.ai/customize/plugins/id/e3345045-932e-4240-884f-df3da8307b40%40anthropic-plugin-directory',
];

// Extra phrases per /tools/<slug> explainer page
export const TOOL_KEYWORDS = {
    'credit-card-reward-calculator': [
        'credit card reward calculator', 'credit card rewards calculator India',
        'credit card rewards calculator Singapore', 'reward points calculator',
        'credit card cashback calculator', 'how many reward points will I earn',
        'credit card reward rate by merchant', 'compare credit card rewards across banks',
    ],
    'mcc-code-lookup': [
        'MCC code lookup', 'merchant category code lookup', 'find MCC of a merchant',
        'MCC code India', 'MCC code Singapore', 'MCC list', 'credit card MCC exclusions',
    ],
    'best-credit-card-finder': [
        'best credit card finder', 'which credit card to use', 'best card for this purchase',
        'best credit card for online shopping', 'best credit card for dining',
        'best credit card for travel', 'credit card optimizer',
    ],
    'points-transfer-calculator': [
        'points transfer calculator', 'credit card points to air miles',
        'reward points transfer partners', 'airline transfer partners India',
        'KrisFlyer transfer partners', 'hotel points transfer calculator', 'miles conversion calculator',
    ],
};

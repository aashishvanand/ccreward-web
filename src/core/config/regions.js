/**
 * The countries the site supports. Shared by the React code, the Worker and the build scripts
 * (plain ES module, no aliases), so URLs, names, flags and currencies come from one place.
 *
 * To add a country: add it here, then import its data files where they are bundled statically
 * (search for "cards_sg.json", "cardImages_sg.json", "transfer_airline_sg.json" and friends).
 */
export const REGION_CONFIG = {
  IN: { name: 'India', flag: '🇮🇳', adjective: 'Indian', currency: 'INR', locale: 'en-IN', exampleBanks: 'HDFC, ICICI, SBI, Axis, AMEX' },
  SG: { name: 'Singapore', flag: '🇸🇬', adjective: 'Singapore', currency: 'SGD', locale: 'en-SG', exampleBanks: 'DBS, OCBC, UOB, Citi, HSBC' },
};

/** Region codes as used in the app ("IN") and in URLs, data files and the API ("in"). */
export const REGION_CODES = Object.keys(REGION_CONFIG);
export const REGION_SLUGS = REGION_CODES.map((code) => code.toLowerCase());

/** { IN: "India", ... } */
export const REGIONS = Object.fromEntries(REGION_CODES.map((code) => [code, REGION_CONFIG[code].name]));

/** Config for a region in either case, or undefined for an unsupported one. */
export const getRegionConfig = (region) => REGION_CONFIG[String(region ?? '').toUpperCase()];

/** "India" for "in" or "IN"; "" for an unsupported region. */
export const regionName = (region) => getRegionConfig(region)?.name ?? '';

/** generateStaticParams value for pages that exist once per region. */
export const regionStaticParams = () => REGION_SLUGS.map((region) => ({ region }));

/** hreflang map for a page that exists in every region: pathFor("in") -> "/in/howto". */
export const regionAlternates = (pathFor, baseUrl = 'https://ccreward.app') =>
  Object.fromEntries(REGION_SLUGS.map((slug) => [getRegionConfig(slug).locale, `${baseUrl}${pathFor(slug)}`]));

/** Whole-unit amount in the region's own currency. */
export const formatRegionMoney = (amount, region) => {
  const { locale, currency } = getRegionConfig(region) ?? REGION_CONFIG.IN;
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
};

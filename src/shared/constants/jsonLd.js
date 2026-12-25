import { REGION_CONFIG, REGION_NAMES } from '../../core/config/regions';
import { SAME_AS } from './seo';
import { APP_STORE_URL, PLAY_STORE_URL } from '../../core/utils/deviceUtils';

export const baseJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "name": "ccreward",
        "url": "https://ccreward.app",
        "logo": {
          "@type": "ImageObject",
          "url": "https://ccreward.app/ccreward_light.png"
        },
        "sameAs": SAME_AS
      },
      {
        "@type": "WebSite",
        "url": "https://ccreward.app",
        "name": "ccreward",
        "description": `Credit card reward calculator for ${REGION_NAMES}: compare reward points, cashback and miles across banks and find the best card for every spend.`
      }
    ]
  };

// The web calculator and the app listings; rendered on the home page only
export const appsJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        "name": "ccreward Credit Card Reward Calculator",
        "url": "https://ccreward.app/tools/credit-card-reward-calculator",
        "applicationCategory": "FinanceApplication",
        "operatingSystem": "Any",
        "browserRequirements": "Requires JavaScript",
        "isAccessibleForFree": true,
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "INR",
          "areaServed": Object.values(REGION_CONFIG).map(({ name }) => ({ "@type": "Country", "name": name }))
        },
        "description": `Calculate the reward points, cashback or miles any purchase earns on credit cards from banks in ${REGION_NAMES}, matched by merchant category code (MCC) with caps and exclusions applied.`,
        "featureList": [
          "Credit card reward calculator across banks",
          "Best card finder for each merchant",
          "MCC code lookup",
          "Points transfer calculator for airline and hotel partners"
        ]
      },
      {
        "@type": "SoftwareApplication",
        "name": "ccreward iOS",
        "operatingSystem": "iOS",
        "applicationCategory": "FinanceApplication",
        "description": `ccreward helps you calculate and maximize your credit card rewards. Compare cards from major banks in ${REGION_NAMES}.`,
        "downloadUrl": APP_STORE_URL,
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "INR" }
      },
      {
        "@type": "SoftwareApplication",
        "name": "ccreward Android",
        "operatingSystem": "Android",
        "applicationCategory": "FinanceApplication",
        "description": `ccreward helps you calculate and maximize your credit card rewards. Compare cards from major banks in ${REGION_NAMES}.`,
        "downloadUrl": PLAY_STORE_URL,
        "offers": { "@type": "Offer", "price": "0", "priceCurrency": "INR" }
      }
    ]
  };

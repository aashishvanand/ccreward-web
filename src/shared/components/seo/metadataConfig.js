import { REGION_NAMES } from "@/core/config/regions";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/core/utils/deviceUtils";

export const pageMetadata = {
  faq: {
    title: "Frequently Asked Questions",
    description: "Find answers to common questions about ccreward, supported banks, features, and usage."
  },
  calculator: {
    title: "Reward Calculator - Calculate Your Credit Card Rewards",
    description: `Calculate and maximize your credit card rewards with ccreward. Compare cards from major banks in ${REGION_NAMES}.`
  },
  myCards: {
    title: "My Credit Cards - Manage Your Card Portfolio",
    description: "Manage and organize your credit card portfolio with ccreward. Track rewards and benefits across multiple cards from different banks."
  },
  topCards: {
    title: "Top Credit Cards - Compare Best Rewards Cards",
    description: "Discover and compare the best credit cards. Find cards with the highest rewards, cashback, and benefits for your spending habits."
  },
  bestCard: {
    title: "Find Your Best Credit Card - Personalized Recommendations",
    description: "Get personalized credit card recommendations based on your spending patterns. Compare and find the best card for your needs with ccreward."
  },
  transferCalculator: {
    title: "Transfer Partner Calculator",
    description: "Calculate airline miles and hotel points conversions from your credit card rewards. Find the best transfer partners with ccreward."
  }
};

// Common metadata values that can be reused
export const commonMetadata = {
  baseUrl: "https://ccreward.app",
  defaultTitle: "ccreward - Maximize Your Credit Card Rewards",
  defaultDescription: "ccreward helps you compare, calculate, and maximize your credit card rewards.",
  defaultOgImage: "https://ccreward.app/og.png",
  keywords: "ccreward, Credit Card Rewards, Reward Calculator, AMEX, Axis Bank, BOB, HDFC, HSBC, ICICI, IDFC First, IndusInd, Kotak, OneCard, RBL, SBI, Standard Chartered, Yes Bank, AU Bank, DBS, OCBC, UOB, CITI",
  appInfo: {
    name: "ccreward",
    iosAppId: "6736835206",
    playStoreUrl: PLAY_STORE_URL,
    iosAppUrl: APP_STORE_URL
  }
};
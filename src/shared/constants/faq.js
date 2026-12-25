import { CARDS } from "@/core/data/cards";
import { REGION_NAMES, regionName } from "@/core/config/regions";
import { bankDisplayName } from "@/core/utils/bankNames";

// Imports all card names: use from server components only and pass the result down as props.
const bankList = ({ issuers }) => Object.keys(issuers).map(bankDisplayName).join(", ");

const faqs = [
  {
    question: "What is ccreward?",
    answer:
      `ccreward is a credit card reward calculator for ${REGION_NAMES}. It works out the points, miles or cashback a purchase earns, based on the merchant's category code (MCC), and finds the best card for each spend.`,
  },
  {
    question: "Which banks are supported?",
    answer:
      Object.entries(CARDS)
        .map(([slug, data]) => `In ${regionName(slug)}, ccreward supports ${bankList(data)}.`)
        .join(" "),
  },
  {
    question: "Is ccreward free to use?",
    answer:
      "Yes, ccreward is free to use with an account, on the web, Android and iOS. An optional Premium plan removes ads and calculates rewards on imported purchases automatically.",
  },
  {
    question: "Does ccreward support Android?",
    answer:
      "Yes, ccreward is available on both Android and iOS platforms, as well as a web application.",
  },
  {
    question: "Can ccreward track my reward points?",
    answer:
      "Not yet. At the moment, ccreward focuses on helping users find the best card for transactions and calculate rewards. Tracking accumulated reward points is a feature we may add in the future.",
  },
  {
    question: "How does ccreward handle my data?",
    answer:
      "ccreward values user privacy. If you use Google or Apple Sign-In, we collect only basic info like email.",
  },
  {
    question: "How often is the data on rewards updated?",
    answer:
      "We strive to keep reward data as accurate as possible and make regular updates to reflect changes in bank offers and terms.",
  },
  {
    question: "Can ccreward suggest the best credit card to apply for?",
    answer:
      "Yes! The 'Suggest Me a Card' feature is in development and will help users identify the top cards based on their spending habits and preferred rewards.",
  },
  {
    question: "Is there an option to share my card portfolio?",
    answer:
      "Currently, there is no option to share your portfolio, but users can save and manage all their cards within the app. If there is demand, we may consider adding a secure sharing feature in the future.",
  },
  {
    question: "Can I give feedback on the app?",
    answer:
      "Yes, feedback is welcome! You can reach out via the web app or through social media channels to share your experience or suggestions.",
  },
  {
    question: "Is there a limit to how many cards I can add?",
    answer:
      "No, you can add as many cards as you like in the app, allowing you to manage and track rewards for multiple credit cards in one place.",
  },
  {
    question: "Does ccreward support international cards?",
    answer:
      `ccreward covers credit cards issued in ${REGION_NAMES}. Cards issued in other countries are not supported yet.`,
  },
  {
    question: "Can ccreward tell me the best card for each transaction?",
    answer:
      "Yes, the 'Find Best Card' feature helps you choose the ideal card based on transaction type, category, and amount to maximize your rewards.",
  },
  {
    question: "Does ccreward offer reminders for payment due dates?",
    answer:
      "Not currently. ccreward is focused on rewards optimization and does not include payment reminders. This feature may be considered in the future.",
  },
  {
    question: "Can I manually add a card if it is not listed?",
    answer:
      "No, currently you cannot manually add cards. However, you can report missing cards, and we’ll prioritize adding them to the app.",
  },
];

export default faqs;

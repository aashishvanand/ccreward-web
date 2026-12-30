"use client";

// src/features/best-card/components/BestCardCalculator.jsx - Enhanced with Analytics
import { useState, useEffect, useCallback, useRef } from "react";
import {
  Box,
  Typography,
  Button,
  CircularProgress,
  Container,
  Autocomplete,
  TextField,
  List,
  Alert,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  IconButton,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Divider,
  Stack,
  useTheme,
  Paper,
} from "@mui/material";
import {
  Info as InfoIcon,
  ExpandMore as ExpandMoreIcon,
} from "@mui/icons-material";
import Header from "@/shared/components/layout/Header";
import Footer from "@/shared/components/layout/Footer";
import PageHeader from "@/shared/components/layout/PageHeader";
import { useAuth } from "@/core/providers/AuthContext";
import { getUserCards } from "@/core/services/api";
import dynamic from "next/dynamic";
const Confetti = dynamic(() => import("react-confetti"), { ssr: false });
import { CardListRenderer } from "./CardListRenderer";
import MoreCardsNeeded from "./MoreCardsNeeded";
import { CARDS_TO_COMPARE } from "@/features/cards/components/CardSlots";
import ValueLead from "./ValueLead";
import DynamicCardInputs, { AnswersKeptNote } from "@/shared/components/ui/DynamicCardInputs";
import {
  fetchBestCardQuestions,
  calculateBestCard,
  fetchMCC,
} from "@/core/services/api";
import useUsageLimit from "@/core/hooks/useUsageLimit";
import { RateLimitedFeature } from "@/core/services/usageLimitService";
import UsageRemainingBadge from "@/shared/components/ui/UsageRemainingBadge";
import LimitReachedCard from "@/shared/components/ui/LimitReachedCard";
import SignInGate from "@/shared/components/auth/SignInGate";
import SignInDialog from "@/shared/components/auth/SignInDialog";
import { debounce, groupBy } from "@/core/utils/functions";
import { calculationErrorMessage, calculationSupport } from "@/core/utils/apiErrors";
import CalculatingNote from "@/shared/components/ui/CalculatingNote";
import SupportAction from "@/shared/components/ui/SupportAction";
import RowsSkeleton from "@/shared/components/ui/RowsSkeleton";
import { useRegion } from "@/core/providers/RegionContext";
import { useAccountLeft } from "@/core/hooks/useAccountLeft";
import { useNewMonth } from "@/core/hooks/useNewMonth";
import { useRegionRequests } from "@/core/hooks/useRegionRequests";
import { askedAnswers, isQuestionAsked, loadCardAnswers, saveCardAnswer } from "@/core/utils/cardAnswers";
import { m } from "framer-motion";
import { formatMoney, getCurrencySymbol, getNativeCurrency, isValidAmount } from "@/core/utils";
import { calculationChanges, outdatedMessage, spendSummary } from "@/core/utils/calculationDetails";
import OutdatedResultNote from "@/shared/components/ui/OutdatedResultNote";
import CurrencyAmountField from "@/shared/components/ui/CurrencyAmountField";
import CurrencyConversionInfo from "@/shared/components/ui/CurrencyConversionInfo";
import FeedbackButtons from "@/shared/components/ui/FeedbackButtons";

// Add analytics imports
import {
  useAnalytics,
  usePagePerformance,
  useEngagementTracking,
  useJourneyTracking,
  useFormTracking,
  useAPITracking,
  useComponentAnalytics,
} from "@/core/hooks/useAnalytics";

const pageVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 260,
      damping: 20,
      when: "beforeChildren",
      staggerChildren: 0.1,
    },
  },
  exit: {
    opacity: 0,
    y: -20,
    transition: { duration: 0.3 },
  },
};

const questionsByCard = (questions) => groupBy(questions, (q) => `${q.bank} - ${q.cardName}`);

const BestCardCalculator = () => {
  const theme = useTheme();
  const { region } = useRegion();

  // Analytics hooks
  const {
    trackButtonClick,
    trackFeatureUsage,
    trackConversion,
    trackEvent,
    trackError,
  } = useAnalytics();
  const { recordCustomMetric } = usePagePerformance("best-card-calculator");
  const { trackCustomEngagement } = useEngagementTracking();
  const { trackJourneyStep, trackJourneyCompletion } = useJourneyTracking();
  const {
    trackFormStart,
    trackFormSubmission,
    trackFieldInteraction,
    trackFormAbandonment,
  } = useFormTracking("best-card-calculator");
  const { trackAPICall } = useAPITracking();
  const { trackComponentError, trackComponentInteraction } =
    useComponentAnalytics("BestCardCalculator");

  const { remaining, limit, canUse } =
    useUsageLimit(RateLimitedFeature.BEST_CARD);

  const [userCards, setUserCards] = useState([]);
  const [selectedMcc, setSelectedMcc] = useState(null);
  const [spentAmount, setSpentAmount] = useState("");
  const [selectedCurrency, setSelectedCurrency] = useState(getNativeCurrency(region));
  const [isLoading, setIsLoading] = useState(false);
  const [isCalculated, setIsCalculated] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [isCardListLoading, setIsCardListLoading] = useState(true);
  const [cardsFailed, setCardsFailed] = useState(false);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [failedImages, setFailedImages] = useState({});
  const [alert, setAlert] = useState({
    open: false,
    message: "",
    severity: "info",
  });
  const [mccOptions, setMccOptions] = useState([]);
  const { user, loading, signInWithGoogle, signInWithApple } = useAuth();
  const [signInOpen, setSignInOpen] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);
  const [advancedMode, setAdvancedMode] = useState(false);
  const [cardQuestions, setCardQuestions] = useState([]);
  const [additionalInputs, setAdditionalInputs] = useState({});
  // Per card, the questions answered on an earlier visit: { [card key]: Set of names }
  const [savedNames, setSavedNames] = useState({});
  const [sortMethod, setSortMethod] = useState("points");
  // What the ranking was calculated with, as { params, form }: form is what puts it back in the fields
  const [calculated, setCalculated] = useState(null);
  const [mccInputValue, setMccInputValue] = useState("");
  const [pointsRanking, setPointsRanking] = useState([]);
  const [rankingByValue, setRankingByValue] = useState([]);
  const [rankingByMiles, setRankingByMiles] = useState([]);
  const [isLoadingMcc, setIsLoadingMcc] = useState(false);
  const [currencyConversion, setCurrencyConversion] = useState(null);
  const [calculationId, setCalculationId] = useState(null);

  const currentRanking =
    sortMethod === "points"
      ? pointsRanking
      : sortMethod === "miles"
      ? rankingByMiles
      : rankingByValue;

  const forgetAnswers = () => {
    setAdditionalInputs({});
    setSavedNames({});
  };
  useAccountLeft(user?.uid, forgetAnswers);
  // "This month" answers no longer hold
  const checkNewMonth = useNewMonth(forgetAnswers);

  // The calculation under way, for its Cancel button
  const calculationRef = useRef(null);

  // The category code in the link, until it's looked up or the visitor picks their own
  const linkedMcc = useRef(null);

  // Handle URL parameters for deep linking
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mccParam = params.get("mcc");
    const amountParam = params.get("amount");
    const currencyParam = params.get("currency");

    if (amountParam && !spentAmount) {
      const parsed = parseFloat(amountParam);
      if (!isNaN(parsed) && parsed > 0) {
        setSpentAmount(parsed.toString());
      }
    }

    if (currencyParam && ["INR", "SGD", "USD", "EUR", "GBP"].includes(currencyParam.toUpperCase())) {
      setSelectedCurrency(currencyParam.toUpperCase());
    }

    linkedMcc.current = mccParam;
  }, []);

  // The lookup needs an account and a region, which can both come after the page opens
  useEffect(() => {
    const code = linkedMcc.current;
    if (!code || !user || !region) return undefined;
    const controller = new AbortController();
    const fillIn = (options) => {
      if (controller.signal.aborted || linkedMcc.current !== code) return;
      linkedMcc.current = null;
      const match = Array.isArray(options) && options.find((option) => option.mcc === code);
      if (match) {
        setSelectedMcc(match);
        setMccInputValue(`${match.mcc} - ${match.name}`);
      } else {
        // Without it the comparison would quietly ignore the merchant
        setAlert({
          open: true,
          message: "We couldn't fill in the merchant from your link. Search for it in the form.",
          severity: "warning",
          source: "mcc",
        });
      }
    };
    fetchMCC(code, controller.signal).then(fillIn, () => fillIn(null));
    return () => controller.abort();
  }, [user, region]);

  // Track page load and initialization
  useEffect(() => {
    trackFeatureUsage("best_card_calculator_loaded", {
      region,
      user_authenticated: !!user,
      device_type: window.innerWidth < 768 ? "mobile" : "desktop",
    });

    trackJourneyStep("best_card_calculator_accessed", {
      user_id: user?.uid || "anonymous",
      region,
    });

    trackFormStart();

    recordCustomMetric("page_load_time", performance.now());
  }, [
    trackFeatureUsage,
    trackJourneyStep,
    trackFormStart,
    recordCustomMetric,
    region,
    user,
  ]);

  // Cards, questions and results belong to one region: clear them when it changes
  const startRequest = useRegionRequests();
  const loadedRegionRef = useRef(region);
  useEffect(() => {
    if (!region || loadedRegionRef.current === region) return;
    const previousRegion = loadedRegionRef.current;
    loadedRegionRef.current = region;
    if (previousRegion === null) {
      // The region is only known after the first render; a currency in the link still wins
      if (!new URLSearchParams(window.location.search).get("currency")) {
        setSelectedCurrency(getNativeCurrency(region));
      }
      return;
    }
    // The old country's own currency follows the switch; a foreign one (USD) stays
    setSelectedCurrency((currency) =>
      currency === getNativeCurrency(previousRegion) ? getNativeCurrency(region) : currency
    );
    setUserCards([]);
    setCardQuestions([]);
    setAdditionalInputs({});
    setSavedNames({});
    setPointsRanking([]);
    setRankingByValue([]);
    setRankingByMiles([]);
    setCurrencyConversion(null);
    setCalculationId(null);
    setCalculated(null);
    setIsCalculated(false);
    setIsLoading(false);
    // The old country's merchant, search and message go too
    setSelectedMcc(null);
    setMccInputValue("");
    setMccOptions([]);
    debouncedFetchMCC("", startMccSearch());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only on a region switch
  }, [region]);

  // Enhanced user cards fetching with analytics
  useEffect(() => {
    let cancelled = false;
    const fetchUserCards = async () => {
      if (user && region) {
        try {
          setIsCardListLoading(true);
          setCardsFailed(false);

          const startTime = performance.now();
          const fetchedCards = await trackAPICall(
            () => getUserCards(region.toLowerCase()),
            "get_user_cards",
            { user_id: user.uid }
          );

          if (cancelled) return;

          const fetchDuration = performance.now() - startTime;

          setUserCards(fetchedCards);

          // Track user cards analytics
          trackEvent("user_cards_loaded_best_card", {
            user_id: user.uid,
            cards_count: fetchedCards.length,
            fetch_duration: Math.round(fetchDuration),
            region,
          });

          recordCustomMetric("user_cards_count", fetchedCards.length);
          recordCustomMetric("cards_fetch_duration", Math.round(fetchDuration));

          // Check if user has enough cards for comparison
          if (fetchedCards.length < 2) {
            trackEvent("insufficient_cards_for_comparison", {
              user_id: user.uid,
              cards_count: fetchedCards.length,
            });
          } else {
            await fetchCardQuestions(fetchedCards, () => cancelled);
          }
        } catch (error) {
          if (cancelled) return;
          setCardsFailed(true);
          trackComponentError("user_cards_fetch_failed", {
            error_message: error.message,
            user_id: user.uid,
          });

          setAlert({
            open: true,
            message: "Error fetching user cards. Please try again.",
            severity: "error",
          });
        } finally {
          if (!cancelled) setIsCardListLoading(false);
        }
      }
    };

    fetchUserCards();
    setHasCalculated(false);
    return () => {
      cancelled = true;
    };
  }, [user, region, trackAPICall, trackEvent, trackComponentError, recordCustomMetric]);

  // Only the latest merchant search may change the page
  const latestMccSearch = useRef(0);
  // The debounced search outlives a render; read the current account
  const userRef = useRef(user);
  userRef.current = user;

  // Drops a running merchant search and the message left by an earlier one
  const startMccSearch = () => {
    setAlert((current) =>
      current.source === "mcc" ? { ...current, open: false } : current
    );
    return ++latestMccSearch.current;
  };

  // Enhanced MCC search with analytics
  const debouncedFetchMCC = useCallback(
    debounce(async (value, searchId) => {
      if (searchId !== latestMccSearch.current) return;
      if (value && value.length >= 2) {
        setIsLoadingMcc(true);
        try {
          const mccData = await trackAPICall(
            () => fetchMCC(value),
            "fetch_mcc"
          );

          // A newer search took over, or the box was cleared
          if (mccData === null || searchId !== latestMccSearch.current) return;
          const options = Array.isArray(mccData) ? mccData : [];
          setMccOptions(options);
          setIsLoadingMcc(false);

          trackEvent("mcc_search_results", {
            query: value,
            results_count: options.length,
            has_results: options.length > 0,
          });
        } catch (error) {
          if (searchId !== latestMccSearch.current) return;
          // Not the search text: this also goes to crash reports, sent even without consent
          trackComponentError("mcc_fetch_failed", {
            error_message: error.message,
          });

          setMccOptions([]);
          setIsLoadingMcc(false);
          // Signed out, the panel above the form already asks to sign in
          if (error.status !== 401 || userRef.current) {
            setAlert({
              open: true,
              message: error.message,
              severity: "error",
              source: "mcc",
            });
          }
        }
      } else {
        setMccOptions([]);
        setIsLoadingMcc(false);
      }
    }, 300),
    [trackAPICall, trackEvent, trackComponentError]
  );

  // Enhanced card questions fetching with analytics
  const fetchCardQuestions = async (cards, isCancelled) => {
    try {
      const startTime = performance.now();
      const cardsData = cards.map((card) => ({
        bank: card.bank,
        cardName: card.cardName,
      }));

      const questions = await trackAPICall(
        () => fetchBestCardQuestions(cardsData),
        "fetch_best_card_questions",
        { cards_count: cardsData.length }
      );

      if (isCancelled()) return;

      const fetchDuration = performance.now() - startTime;

      setCardQuestions(questions);

      const saved = Object.fromEntries(
        Object.entries(questionsByCard(questions)).map(([cardKey, asked]) => [
          cardKey,
          loadCardAnswers(user?.uid, { region, bank: asked[0].bank, cardName: asked[0].cardName }, asked),
        ])
      );
      setAdditionalInputs(saved);
      setSavedNames(
        Object.fromEntries(Object.entries(saved).map(([cardKey, given]) => [cardKey, new Set(Object.keys(given))]))
      );

      trackEvent("card_questions_loaded", {
        user_id: user?.uid,
        cards_count: cardsData.length,
        questions_count: questions.length,
        fetch_duration: Math.round(fetchDuration),
      });

      recordCustomMetric("card_questions_loaded", questions.length);
    } catch (error) {
      if (isCancelled()) return;
      trackComponentError("card_questions_fetch_failed", {
        error_message: error.message,
        cards_count: cards.length,
      });

      setAlert({
        open: true,
        message: "Error fetching card questions. Please try again.",
        severity: "error",
      });
      setCardQuestions([]);
    }
  };

  const handleMccInputChange = (event, newValue, reason) => {
    if (reason === "input") linkedMcc.current = null;
    setMccInputValue(newValue);

    trackFieldInteraction("mcc_search", "input_change");

    if (newValue && newValue.length >= 2) {
      trackCustomEngagement("mcc_search_interaction", {
        query_length: newValue.length,
      });
    }

    debouncedFetchMCC(newValue, startMccSearch());
  };

  /** What to send for these answers to every card's questions. */
  const paramsFor = (inputs) => {
    const answers = {};
    const questions = questionsByCard(cardQuestions);
    const cards = userCards
      .filter((card) => card.bank && card.cardName)
      .map((card) => {
        const cardKey = `${card.bank} - ${card.cardName}`;
        const cardAnswers = askedAnswers(questions[cardKey] ?? [], inputs[cardKey] ?? {}, selectedMcc?.mcc);
        const given = Object.entries(cardAnswers).filter(
          ([, value]) => value !== null && value !== undefined && value !== ""
        );
        if (given.length > 0) answers[cardKey] = Object.fromEntries(given);

        return { bank: card.bank, cardName: card.cardName };
      });
    return {
      cards,
      mcc: selectedMcc ? selectedMcc.mcc : null,
      amount: parseFloat(spentAmount),
      currency: selectedCurrency,
      answers,
    };
  };

  const currentParams = paramsFor(additionalInputs);
  const changes = calculated ? calculationChanges(calculated.params, currentParams) : [];
  // The ranking on screen is for earlier details. It waits for "Calculate again": every
  // calculation counts towards the daily limit.
  const isOutdated = changes.length > 0 && !isLoading;

  // null until a signed-in visitor's cards are in. When they couldn't be loaded the form stays:
  // we don't know that there are too few.
  let needsCards = false;
  if (user && !cardsFailed && userCards.length < CARDS_TO_COMPARE) {
    needsCards = isCardListLoading ? null : true;
  }

  const handleGoBack = () => {
    const { form } = calculated;
    linkedMcc.current = null;
    setSelectedMcc(form.mcc);
    setSpentAmount(form.amount);
    setSelectedCurrency(form.currency);
    setAdditionalInputs(form.inputs);
  };

  // Enhanced calculation with comprehensive analytics
  const handleCalculate = useCallback(async () => {
    if (!isValidAmount(spentAmount)) {
      trackFormSubmission(false, "Invalid spent amount");

      setAlert({
        open: true,
        message: "Please enter a valid spent amount",
        severity: "error",
      });
      return;
    }

    // Results need an account: ask before checking the wallet or calling the API
    if (!user) {
      setSignInOpen(true);
      return;
    }

    if (userCards.length < 2) {
      trackFormSubmission(false, "Insufficient cards");

      setAlert({
        open: true,
        // With too few cards there's no form, so here they didn't load
        message: "Your cards didn't load. Refresh the page to try again.",
        severity: "error",
      });
      return;
    }

    // Usage limit guard
    if (!canUse) {
      setLimitOpen(true);
      return;
    }

    trackButtonClick("calculate_best_card", {
      cards_count: userCards.length,
      has_mcc: !!selectedMcc,
      spent_amount: parseFloat(spentAmount),
      advanced_mode: advancedMode,
      additional_inputs_count: Object.keys(additionalInputs).length,
    });

    trackJourneyStep("best_card_calculation_initiated", {
      cards_count: userCards.length,
      calculation_amount: parseFloat(spentAmount),
    });

    const inputs = checkNewMonth() ? {} : additionalInputs;
    const calculationParams = paramsFor(inputs);
    const { cards } = calculationParams;

    if (calculated && calculationChanges(calculated.params, calculationParams).length === 0) {
      trackEvent("duplicate_calculation_prevented", {
        user_id: user?.uid,
        cards_count: cards.length,
      });

      setAlert({
        open: true,
        message:
          "Calculation parameters haven't changed. No need to recalculate.",
        severity: "info",
      });
      return;
    }

    setIsLoading(true);
    const isStale = startRequest();
    const startTime = performance.now();
    const controller = new AbortController();
    calculationRef.current = controller;

    try {
      const response = await trackAPICall(
        () => calculateBestCard(calculationParams, controller.signal),
        "calculate_best_card",
        {
          cards_count: cards.length,
          has_mcc: !!selectedMcc,
          amount: parseFloat(spentAmount),
        }
      );

      if (isStale() || !response) return; // null: cancelled

      const calculationDuration = performance.now() - startTime;

      setPointsRanking(response.rankingByPoints);
      setRankingByValue(response.rankingByValue);
      setRankingByMiles(response.rankingByMiles);
      setCurrencyConversion(response.currencyConversion || null);
      setCalculationId(response.calculationId || null);
      setIsCalculated(true);
      setCalculated({
        params: calculationParams,
        form: { mcc: selectedMcc, amount: spentAmount, currency: selectedCurrency, inputs },
      });

      // Track successful calculation
      trackFormSubmission(true);
      trackConversion("best_card_calculated", parseFloat(spentAmount));

      trackJourneyCompletion("best_card_calculation_success", {
        cards_compared: cards.length,
        calculation_duration: Math.round(calculationDuration),
        top_card_bank: response.rankingByPoints[0]?.bank,
        top_card_name: response.rankingByPoints[0]?.cardName,
      });

      trackEvent("best_card_calculation_success", {
        user_id: user?.uid,
        cards_count: cards.length,
        calculation_duration: Math.round(calculationDuration),
        mcc_used: selectedMcc?.mcc || "none",
        amount: parseFloat(spentAmount),
        top_card: `${response.rankingByPoints[0]?.bank} ${response.rankingByPoints[0]?.cardName}`,
        advanced_mode_used: advancedMode,
        region,
      });

      recordCustomMetric(
        "calculation_duration",
        Math.round(calculationDuration)
      );
      recordCustomMetric("cards_compared", cards.length);

      if (!hasCalculated) {
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 5000);
        setHasCalculated(true);

        trackEvent("first_best_card_calculation", {
          user_id: user?.uid,
          cards_count: cards.length,
        });
      }
    } catch (error) {
      if (isStale()) return;
      const calculationDuration = performance.now() - startTime;

      trackFormSubmission(false, error.message);
      trackComponentError("best_card_calculation_failed", {
        error_message: error.message,
        calculation_duration: Math.round(calculationDuration),
        cards_count: cards.length,
        user_id: user?.uid,
      });

      handleCalculationError(error);
    } finally {
      if (!isStale()) setIsLoading(false);
    }
  }, [
    spentAmount,
    userCards,
    selectedMcc,
    selectedCurrency,
    additionalInputs,
    cardQuestions,
    calculated,
    hasCalculated,
    advancedMode,
    trackButtonClick,
    trackJourneyStep,
    trackJourneyCompletion,
    trackFormSubmission,
    trackConversion,
    trackEvent,
    trackComponentError,
    trackAPICall,
    recordCustomMetric,
    user,
    canUse,
    startRequest,
    checkNewMonth,
  ]);

  const handleCalculationError = (error) => {
    if (error.limitReached) {
      setLimitOpen(true);
      return;
    }
    if (error.status === 429) {
      setAlert({
        open: true,
        message: error.message,
        severity: "warning",
      });
    } else {
      setAlert({
        open: true,
        message: calculationErrorMessage(error, "Error calculating best card. Please try again."),
        support: calculationSupport(error),
        severity: "error",
      });
    }
  };

  // Enhanced sort method change with analytics
  const handleSortMethodChange = (event, newMethod) => {
    if (newMethod !== null) {
      trackButtonClick("sort_method_change", {
        old_method: sortMethod,
        new_method: newMethod,
        results_count: currentRanking.length,
      });

      trackCustomEngagement("results_sorting_interaction", {
        sort_method: newMethod,
      });

      setSortMethod(newMethod);
    }
  };

  // Enhanced advanced mode toggle with analytics
  const handleAdvancedModeToggle = (event, isExpanded) => {
    trackButtonClick("advanced_mode_toggle", {
      new_state: isExpanded,
      questions_available: cardQuestions.length,
    });

    trackCustomEngagement("advanced_mode_interaction", {
      expanded: isExpanded,
    });

    setAdvancedMode(isExpanded);
  };

  const handleImageError = (cardId) => {
    setFailedImages((prev) => ({
      ...prev,
      [cardId]: true,
    }));
  };

  const handleAdditionalInputChange = useCallback(
    (cardKey, inputKey, value, question) => {
      trackFieldInteraction("advanced_input", "change");
      checkNewMonth(); // or a later check would take this answer for last month's
      saveCardAnswer(user?.uid, { region, bank: question.bank, cardName: question.cardName }, question, value);
      setSavedNames((prev) => ({
        ...prev,
        [cardKey]: new Set([...(prev[cardKey] ?? [])].filter((name) => name !== inputKey)),
      }));

      setAdditionalInputs((prevInputs) => ({
        ...prevInputs,
        [cardKey]: {
          ...(prevInputs[cardKey] || {}),
          [inputKey]: value,
        },
      }));
    },
    [trackFieldInteraction, user, region, checkNewMonth]
  );

  // Cards with a question for the selected merchant
  const askedCards = Object.entries(questionsByCard(cardQuestions)).filter(([cardKey, questions]) =>
    questions.some((q) => isQuestionAsked(q, additionalInputs[cardKey] ?? {}, selectedMcc?.mcc, questions))
  );
  // Shown while the questions are folded away, because these answers count in the result
  const savedCount = askedCards.reduce(
    (count, [cardKey, questions]) =>
      count
      + Object.keys(askedAnswers(questions, additionalInputs[cardKey] ?? {}, selectedMcc?.mcc))
        .filter((name) => savedNames[cardKey]?.has(name)).length,
    0
  );

  // Track form abandonment on component unmount
  useEffect(() => {
    return () => {
      if (spentAmount && !isCalculated) {
        trackFormAbandonment("spent_amount");
      }
    };
  }, [spentAmount, isCalculated, trackFormAbandonment]);

  // Track scroll engagement
  useEffect(() => {
    const handleScroll = () => {
      const scrollPercent = Math.round(
        (window.scrollY /
          (document.documentElement.scrollHeight - window.innerHeight)) *
          100
      );

      if (scrollPercent > 0 && scrollPercent % 25 === 0) {
        trackCustomEngagement("page_scroll", {
          scroll_percentage: scrollPercent,
          has_results: isCalculated,
          cards_count: userCards.length,
        });
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isCalculated, userCards.length, trackCustomEngagement]);

  return (
    <m.div
      variants={pageVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
    >
      <Box
        sx={{ display: "flex", flexDirection: "column", minHeight: "100vh", position: "relative", overflow: "hidden" }}
      >
        <Header />
        {loading ? (
          <Box
            component="main" id="main"
            sx={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              flexGrow: 1,
              minHeight: "50vh",
            }}
          >
            <CircularProgress />
          </Box>
        ) : (
          <Container
            component="main" id="main"
            sx={{
              mt: 4,
              mb: 4,
              flexGrow: 1,
            }}
          >
          {showConfetti && <Confetti />}
          <PageHeader 
            title="Best Card Calculator" 
            subtitle="Find the best card to use for your next purchase." 
          />

          <SignInGate
            action="find your Best Card"
            feature={RateLimitedFeature.BEST_CARD}
            sx={{ mb: 3 }}
          />

          {needsCards === null ? (
            <Paper elevation={2} sx={{ p: { xs: 2, sm: 4 }, borderRadius: 2 }}>
              <RowsSkeleton label="Loading your cards" />
            </Paper>
          ) : needsCards ? (
            <MoreCardsNeeded cards={userCards} />
          ) : (
          <Paper
            elevation={2}
            sx={{ p: { xs: 2, sm: 4 }, borderRadius: 2 }}
          >
            {user && (
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
                <UsageRemainingBadge remaining={remaining} limit={limit} />
              </Box>
            )}
            <LimitReachedCard
              feature={RateLimitedFeature.BEST_CARD}
              open={limitOpen}
              onDismiss={() => setLimitOpen(false)}
              sx={{ mb: 2 }}
            />
            <Stack spacing={3}>
              <Autocomplete
                options={mccOptions}
                value={selectedMcc}
                onChange={(event, newValue) => {
                  setSelectedMcc(newValue);
                  trackFieldInteraction("mcc_selection", "select");

                  if (newValue) {
                    trackEvent("mcc_selected", {
                      mcc_code: newValue.mcc,
                      mcc_name: newValue.name,
                    });
                  }
                }}
                inputValue={mccInputValue}
                onInputChange={handleMccInputChange}
                getOptionLabel={(option) => `${option.mcc} - ${option.name}`}
                loading={isLoadingMcc}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Search Merchant or MCC (Optional)"
                    fullWidth
                    slotProps={{
                      ...params.slotProps,

                      input: {
                        ...params.slotProps.input,
                        endAdornment: (
                          <>
                            {isLoadingMcc ? (
                              <CircularProgress size={20} />
                            ) : null}
                            {params.slotProps.input.endAdornment}
                          </>
                        ),
                      }
                    }}
                  />
                )}
                renderOption={(props, option) => (
                  <li {...props}>
                    <Box>
                      <Typography variant="body1">
                        {option.mcc} - {option.name}
                      </Typography>
                      {option.knownMerchants?.length > 0 && (
                        <Typography
                          variant="body2"
                          sx={{
                            color: "text.secondary",
                          }}
                        >
                          Known merchants: {option.knownMerchants.join(", ")}
                        </Typography>
                      )}
                    </Box>
                  </li>
                )}
                filterOptions={(options) => options}
                noOptionsText={
                  mccInputValue.length < 2
                    ? "Type at least 2 characters to search"
                    : "No options found"
                }
              />

              <CurrencyAmountField
                currency={selectedCurrency}
                onCurrencyChange={(val) => {
                  setSelectedCurrency(val);
                  trackFieldInteraction("currency", "select");
                }}
                amount={spentAmount}
                onAmountChange={(val) => {
                  setSpentAmount(val);
                  if (val) trackFieldInteraction("spent_amount", "input");
                }}
                disabled={isLoading}
              />

              <Accordion
                expanded={advancedMode}
                onChange={handleAdvancedModeToggle}
                disableGutters
                elevation={0}
                sx={{
                  // Match the rounded inputs above instead of a square panel
                  "&, &:first-of-type, &:last-of-type": { borderRadius: "16px" },
                  border: 1,
                  borderColor: "divider",
                  overflow: "hidden",
                  "&::before": { display: "none" },
                }}
              >
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Box>
                    <Typography>Advanced Mode</Typography>
                    {savedCount > 0 && (
                      <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        {savedCount} {savedCount === 1 ? "answer" : "answers"} filled in from before
                      </Typography>
                    )}
                  </Box>
                </AccordionSummary>
                <AccordionDetails>
                  {askedCards.length === 0 ? (
                    <Typography>
                      No additional questions available for the selected
                      criteria.
                    </Typography>
                  ) : (
                    askedCards.map(([cardKey, questions]) => (
                      <Box key={cardKey} sx={{ mb: 4 }}>
                        <Typography variant="h6" sx={{ mb: 2 }}>
                          {cardKey}
                        </Typography>
                        <DynamicCardInputs
                          cardConfig={questions}
                          onChange={(inputKey, value, question) =>
                            handleAdditionalInputChange(cardKey, inputKey, value, question)
                          }
                          currentInputs={additionalInputs[cardKey] || {}}
                          selectedMcc={selectedMcc}
                          savedNames={savedNames[cardKey]}
                          keptNote={false}
                        />
                        <Divider sx={{ my: 2 }} />
                      </Box>
                    ))
                  )}
                  {askedCards.length > 0 && <AnswersKeptNote />}
                </AccordionDetails>
              </Accordion>

                <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                  <Button
                    variant="contained"
                    onClick={handleCalculate}
                    disabled={!isValidAmount(spentAmount) || isLoading}
                    sx={{ flex: 1, height: 48 }}
                  >
                    {isLoading ? (
                      <CircularProgress size={24} color="inherit" />
                    ) : (
                      isOutdated ? "Calculate again" : "Calculate Best Card"
                    )}
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={() => {
                      linkedMcc.current = null;
                      setSelectedMcc(null);
                      setSpentAmount("");
                      setSelectedCurrency(getNativeCurrency(region));
                      setAdditionalInputs({});
                      setSavedNames({});
                      setIsCalculated(false);
                      setPointsRanking([]);
                      setRankingByValue([]);
                      setRankingByMiles([]);
                      setCurrencyConversion(null);
                      setCalculationId(null);
                      setCalculated(null);
                      setMccInputValue("");
                      debouncedFetchMCC("", startMccSearch());
                    }}
                    sx={{ flex: 1, height: 48 }}
                  >
                    Clear
                  </Button>
                </Stack>

              {isLoading && (
                <CalculatingNote
                  title="Finding your best card…"
                  detail={`Checking your ${userCards.length} cards: ${spendSummary(currentParams, selectedMcc)}`}
                  onCancel={() => calculationRef.current?.abort()}
                />
              )}

              {isLoading && !isCalculated && <RowsSkeleton rows={Math.min(userCards.length, 4)} />}

              {isCalculated && calculated && (
                <Box>
                  <OutdatedResultNote
                    message={isOutdated ? outdatedMessage(changes, calculated.params, currentParams) : ""}
                    backLabel={
                      changes.length === 1 && changes[0] === "amount"
                        ? `Go back to ${formatMoney(calculated.params.amount, calculated.params.currency)}`
                        : "Go back to the old details"
                    }
                    onBack={handleGoBack}
                  />
                  <Typography variant="body2" sx={{ mt: 1.5, color: "text.secondary" }}>
                    {spendSummary(calculated.params, calculated.form.mcc)}
                  </Typography>
                </Box>
              )}

              {isCalculated && !isOutdated && (
                <ValueLead cards={currentRanking} metric={sortMethod} />
              )}

              {isCalculated && (
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: { xs: "column", sm: "row" },
                    alignItems: { xs: "stretch", sm: "center" },
                    justifyContent: "flex-end",
                    gap: 1,
                    mb: 2,
                  }}
                >
                  <Typography
                    id="rank-by-label"
                    variant="body2"
                    sx={{ color: "text.secondary" }}
                  >
                    Rank by
                  </Typography>
                  <ToggleButtonGroup
                    value={sortMethod}
                    exclusive
                    onChange={handleSortMethodChange}
                    aria-labelledby="rank-by-label"
                    sx={{ width: { xs: "100%", sm: "auto" } }}
                  >
                    <ToggleButton value="points" sx={{ flex: { xs: 1, sm: "initial" } }}>
                      Points/Cashback
                    </ToggleButton>
                    <ToggleButton value="value" sx={{ flex: { xs: 1, sm: "initial" } }}>
                      Value ({getCurrencySymbol(region)})
                    </ToggleButton>
                    <ToggleButton value="miles" sx={{ flex: { xs: 1, sm: "initial" } }}>
                      Miles
                    </ToggleButton>
                  </ToggleButtonGroup>
                </Box>
              )}

              {isCalculated && currencyConversion && (
                <CurrencyConversionInfo
                  currencyConversion={currencyConversion}
                />
              )}

              <List sx={{ width: "100%" }}>
                {/* The placeholder rows above stand in for the list during a first calculation */}
                {(isCalculated || !isLoading) && (
                  <CardListRenderer
                    isCardListLoading={isCardListLoading}
                    isCalculated={isCalculated}
                    cardRewards={currentRanking}
                    userCards={userCards}
                    failedImages={failedImages}
                    handleImageError={handleImageError}
                    metric={sortMethod}
                    isOutdated={isOutdated}
                  />
                )}
              </List>

              {isCalculated && (
                // Hidden, not removed, to keep a vote already given
                <Box sx={{ display: changes.length > 0 ? "none" : undefined }}>
                  <FeedbackButtons
                    key={calculationId}
                    calculationId={calculationId}
                  />
                </Box>
              )}
            </Stack>
          </Paper>
          )}
        </Container>
      )}
        {alert.open && (
          <Alert
            severity={alert.severity}
            onClose={() => setAlert({ ...alert, open: false })}
            action={alert.support && (
              <SupportAction
                subject="Best Card problem"
                details={alert.support}
                onClose={() => setAlert({ ...alert, open: false })}
              />
            )}
            sx={{
              position: "fixed",
              bottom: "calc(var(--consent-banner-space, 0px) + 24px)",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: theme.zIndex.snackbar,
              maxWidth: "90%",
              width: "auto",
              boxShadow: theme.shadows[8],
            }}
          >
            {alert.message}
          </Alert>
        )}
        <SignInDialog
          open={signInOpen}
          onClose={() => setSignInOpen(false)}
          onCancel={() => setSignInOpen(false)}
          title="Sign in to find your Best Card"
          message="The Best Card for this spend shows once you sign in and add your cards. It keeps your cards in sync with the ccreward app."
          onGoogleSignIn={() => signInWithGoogle().then(() => setSignInOpen(false), () => {})}
          onAppleSignIn={() => signInWithApple().then(() => setSignInOpen(false), () => {})}
        />
        <Footer />
      </Box>
    </m.div>
  );
};

export default BestCardCalculator;
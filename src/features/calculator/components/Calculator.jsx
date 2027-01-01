"use client";

import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from "react";
import {
  Box,
  Container,
  Typography,
  Alert,
  Stack,
  useTheme,
  CircularProgress,
  Paper,
} from "@mui/material";
import { useAuth } from "@/core/providers/AuthContext";
import { getUserCards, addUserCard } from "@/core/services/api";
import Header from "@/shared/components/layout/Header";
import Footer from "@/shared/components/layout/Footer";
import PageHeader from "@/shared/components/layout/PageHeader";
import CalculatorForm from "./CalculatorForm";
import AddToMyCardsButton from "../../cards/components/AddToMyCardsButton";
import { addCardFailure } from "../../cards/addCardErrors";
import QuickCardSelector from "@/shared/components/ui/QuickCardSelector";
import { ReportMissingButton, ReportIncorrectButton } from "@/shared/components/ui/ReportButtons";
import FeedbackButtons from "@/shared/components/ui/FeedbackButtons";
import MissingBankCardForm from "./ReportForms/MissingBankCardForm";
import IncorrectRewardReportForm from "./ReportForms/IncorrectRewardReportForm";
import ErrorAlert from "@/shared/components/ui/ErrorAlert";
import { calculateRewards } from "@/core/services/api";
import { logCalculation } from "@/core/services/analytics";
import { useCardSelection } from "./CalculatorHooks";
import CalculationResults from "./CalculationResults";
import OutdatedResultNote from "@/shared/components/ui/OutdatedResultNote";
import useUsageLimit from "@/core/hooks/useUsageLimit";
import { RateLimitedFeature } from "@/core/services/usageLimitService";
import UsageRemainingBadge from "@/shared/components/ui/UsageRemainingBadge";
import LimitReachedCard from "@/shared/components/ui/LimitReachedCard";
import SignInGate from "@/shared/components/auth/SignInGate";
import SignInDialog from "@/shared/components/auth/SignInDialog";
import dynamic from "next/dynamic";
const Confetti = dynamic(() => import("react-confetti"), { ssr: false });
import ReferralButton from "./ReferralButton";
import { calculationErrorMessage, calculationSupport } from "@/core/utils/apiErrors";
import CalculatingNote from "@/shared/components/ui/CalculatingNote";
import SupportAction from "@/shared/components/ui/SupportAction";
import { useRegion } from "@/core/providers/RegionContext";
import { useAccountLeft } from "@/core/hooks/useAccountLeft";
import { useNewMonth } from "@/core/hooks/useNewMonth";
import { useRegionRequests } from "@/core/hooks/useRegionRequests";
import { askedAnswers, loadCardAnswers, saveCardAnswer } from "@/core/utils/cardAnswers";
import { calculationChanges, outdatedMessage, spendSummary } from "@/core/utils/calculationDetails";
import { formatMoney, isValidAmount } from "@/core/utils/currency";
import { m } from "framer-motion";
import {
  useAnalytics,
  usePagePerformance,
  useFormTracking,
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

function Calculator() {
  const theme = useTheme();
  const { region, isInitialized, isLoading } = useRegion();
  const { user, isAuthenticated, loading, signInWithGoogle, signInWithApple } = useAuth();
  const [signInOpen, setSignInOpen] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);
  const [userCards, setUserCards] = useState([]);
  const [isFetchingUserData, setIsFetchingUserData] = useState(true);
  const [isCalculating, setIsCalculating] = useState(false);
  const [error, setError] = useState(null);
  const [alert, setAlert] = useState({
    open: false,
    message: "",
    severity: "info",
  });
  const [showConfetti, setShowConfetti] = useState(false);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [missingFormOpen, setMissingFormOpen] = useState(false);
  const [incorrectRewardReportOpen, setIncorrectRewardReportOpen] =
    useState(false);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);

  const { remaining, limit, canUse } =
    useUsageLimit(RateLimitedFeature.CALCULATOR);

  const {
    selectedBank,
    selectedCard,
    selectedMcc,
    spentAmount,
    selectedCurrency,
    additionalInputs,
    handleBankChange,
    handleCardChange,
    handleMccChange,
    handleSpentAmountChange,
    handleCurrencyChange,
    handleAdditionalInputChange,
    fillAdditionalInputs,
    resetAllFields,
  } = useCardSelection();

  // The selected card's questions, and which of them were answered on an earlier visit
  const [cardQuestions, setCardQuestions] = useState([]);
  const [savedNames, setSavedNames] = useState(() => new Set());
  // The questions load outlives a render; read the current answers
  const inputsRef = useRef(additionalInputs);
  inputsRef.current = additionalInputs;

  const [calculationResult, setCalculationResult] = useState(null);
  const [calculationId, setCalculationId] = useState(null);
  const [calculationPerformed, setCalculationPerformed] = useState(false);
  // What the result was calculated with, as { inputs, form }: form is what puts it back in the fields
  const [calculated, setCalculated] = useState(null);
  const startRequest = useRegionRequests();
  // The calculation under way, for its Cancel button
  const calculationRef = useRef(null);
  const { trackButtonClick, trackFeatureUsage, trackConversion } =
    useAnalytics();
  const { recordCustomMetric } = usePagePerformance("calculator");
  const { trackFormStart, trackFormSubmission } =
    useFormTracking("reward-calculator");

  useEffect(() => {
    trackFeatureUsage("calculator_loaded", { region });
    trackFormStart();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchUserCards = async () => {
      if (user) {
        setIsFetchingUserData(true);
        try {
          const fetchedCards = await getUserCards(region.toLowerCase());
          if (cancelled) return;
          setUserCards(fetchedCards);
          setError(null);
        } catch (err) {
          if (cancelled) return;
          console.error("Error fetching cards:", err);
          setError("Failed to fetch user cards. Please try again later.");
        } finally {
          if (!cancelled) setIsFetchingUserData(false);
        }
      } else {
        setIsFetchingUserData(false);
      }
    };

    if (!loading) {
      if (!user) {
        setIsFetchingUserData(false);
      } else if (region) {
        fetchUserCards();
      }
    }
    return () => {
      cancelled = true;
    };
  }, [user, loading, region]);

  // The form clears itself on a region switch; the old country's result goes with it
  useEffect(() => {
    setCalculationResult(null);
    setCalculationId(null);
    setCalculationPerformed(false);
    setIsCalculating(false);
    setCalculated(null);
  }, [region]);

  const handleAddCard = useCallback(async () => {
    if (user && region) {
      const isStale = startRequest();
      try {
        const country = region.toLowerCase();
        const apiPayload = {
          bank: selectedBank,
          cardName: selectedCard,
          country,
        };
        await addUserCard(apiPayload);
        // After a region switch the list on screen is another country's
        if (!isStale()) {
          setUserCards((prevCards) => [
            ...prevCards,
            { ...apiPayload, id: `${selectedBank}_${selectedCard}` },
          ]);
        }
        setAlert({
          open: true,
          message: "Card added to your collection successfully!",
          severity: "success",
        });
      } catch (error) {
        console.error("Error adding card:", error);
        setAlert({
          open: true,
          ...addCardFailure(error),
        });
      }
    }
  }, [user, region, selectedBank, selectedCard, startRequest]);

  // Loading problems in the form (banks, cards, questions, merchants). Stable: the form's
  // effects depend on it.
  const handleFormError = useCallback((message, severity = "error", source = "form") => {
    setAlert({ open: true, message, severity, source });
  }, []);

  // The form is loading again: its earlier message no longer applies
  const handleFormErrorClear = useCallback((source) => {
    setAlert((current) =>
      current.source === source ? { ...current, open: false } : current
    );
  }, []);

  const handleQuestionsLoaded = (loaded, card) => {
    const questions = Array.isArray(loaded) ? loaded : loaded?.questions ?? [];
    const saved = loadCardAnswers(user?.uid, card, questions);
    setCardQuestions(questions);
    // Already answered on this page, just before signing in: that answer wins
    const given = inputsRef.current;
    setSavedNames((names) => new Set(Object.keys(saved).filter((name) => names.has(name) || !(name in given))));
    fillAdditionalInputs({ ...saved, ...given });
  };

  const forgetAnswers = () => {
    fillAdditionalInputs({});
    setSavedNames(new Set());
  };
  useAccountLeft(user?.uid, forgetAnswers);
  // "This month" answers no longer hold
  const checkNewMonth = useNewMonth(forgetAnswers);

  const handleAnswer = (name, value, question) => {
    checkNewMonth(); // or a later check would take this answer for last month's
    handleAdditionalInputChange(name, value);
    setSavedNames((names) => new Set([...names].filter((saved) => saved !== name)));
    saveCardAnswer(user?.uid, { region, bank: selectedBank, cardName: selectedCard }, question, value);
  };

  // What the calculation uses, and what a report about it shows
  const answers = useMemo(
    () => askedAnswers(cardQuestions, additionalInputs, selectedMcc?.mcc),
    [cardQuestions, additionalInputs, selectedMcc]
  );

  const inputs = {
    bank: selectedBank,
    card: selectedCard,
    mcc: selectedMcc ? selectedMcc.mcc : null,
    amount: parseFloat(spentAmount),
    currency: selectedCurrency,
    answers,
    country: region?.toLowerCase(),
  };
  const changes = calculated ? calculationChanges(calculated.inputs, inputs) : [];
  // The result on screen is for earlier details. It waits for "Calculate again": every
  // calculation counts towards the daily limit.
  const isOutdated = changes.length > 0 && !isCalculating;
  const hasResult = Boolean(calculationPerformed && calculationResult && calculated);

  const handleGoBack = () => {
    const { form } = calculated;
    handleBankChange(form.bank);
    handleCardChange(form.card);
    handleMccChange(form.mcc);
    handleSpentAmountChange(form.amount);
    handleCurrencyChange(form.currency);
    setCardQuestions(form.questions);
    // A question left open then stays open, instead of taking an answer saved since
    fillAdditionalInputs({
      ...Object.fromEntries(form.questions.map(({ name }) => [name, undefined])),
      ...form.answers,
    });
  };

  const handleQuickCardSelect = useCallback((bank, cardName) => {
    handleBankChange(bank);
    handleCardChange(cardName);
  }, [handleBankChange, handleCardChange]);

  const handleClearAll = useCallback(() => {
    resetAllFields();
    setCalculationResult(null);
    setCalculationId(null);
    setCalculationPerformed(false);
    setCalculated(null);
  }, [resetAllFields]);

  const handleCalculate = useCallback(async () => {
    if (!isValidAmount(spentAmount)) {
      setAlert({
        open: true,
        message: isLoadingQuestions
          ? "Please wait for questions to load before calculating."
          : "Please enter a valid spent amount",
        severity: "error",
      });
      return;
    }

    // Results need an account: ask before calling the API instead of failing with a 401
    if (!user) {
      setSignInOpen(true);
      return;
    }

    // Usage limit guard
    if (!canUse) {
      setLimitOpen(true);
      return;
    }

    trackButtonClick("calculate_rewards", {
      bank: selectedBank,
      card: selectedCard,
      amount: spentAmount,
      has_mcc: !!selectedMcc,
    });

    const currentAnswers = checkNewMonth() ? {} : answers;
    const currentInputs = { ...inputs, answers: currentAnswers };

    if (calculated && calculationChanges(calculated.inputs, currentInputs).length === 0) {
      return;
    }

    setIsCalculating(true);
    const isStale = startRequest();
    const controller = new AbortController();
    calculationRef.current = controller;
    try {
      const result = await calculateRewards(currentInputs, controller.signal);
      if (isStale() || !result) return; // null: cancelled

      trackFormSubmission(true);
      trackConversion("reward_calculation", parseFloat(spentAmount));

      recordCustomMetric("calculation_success", 1);

      logCalculation({
        bank: selectedBank,
        card: selectedCard,
        mcc: selectedMcc?.mcc,
        amount: parseFloat(spentAmount),
        country: region.toLowerCase(),
      });

      setCalculationResult(result);
      setCalculationId(result.calculationId || null);
      setCalculationPerformed(true);
      setCalculated({
        inputs: currentInputs,
        form: {
          bank: selectedBank,
          card: selectedCard,
          mcc: selectedMcc,
          amount: spentAmount,
          currency: selectedCurrency,
          answers: currentAnswers,
          questions: cardQuestions,
        },
      });

      if (!hasCalculated) {
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 5000);
        setHasCalculated(true);
      }
    } catch (error) {
      if (isStale()) return;
      console.error("Error calculating rewards:", error);
      trackFormSubmission(false, error.message);
      recordCustomMetric("calculation_error", 1);
      handleCalculationError(error);
    } finally {
      if (!isStale()) setIsCalculating(false);
    }
  }, [
    spentAmount,
    selectedBank,
    selectedCard,
    selectedMcc,
    selectedCurrency,
    answers,
    cardQuestions,
    calculated,
    hasCalculated,
    isLoadingQuestions,
    region,
    canUse,
    user,
    startRequest,
    checkNewMonth,
  ]);

  const handleCalculationError = (error) => {
    if (error.limitReached) {
      setLimitOpen(true);
      return;
    }

    setAlert({
      open: true,
      message: calculationErrorMessage(error, "Error calculating rewards. Please try again."),
      support: calculationSupport(error),
      severity: error.status === 429 ? "warning" : "error",
    });
  };

  const incorrectReportFormData = useMemo(() => ({
    bank: selectedBank,
    card: selectedCard,
    mcc: selectedMcc ? `${selectedMcc.mcc} - ${selectedMcc.name}` : "Not selected",
    spentAmount,
    additionalInputs: answers,
    calculationResult,
  }), [selectedBank, selectedCard, selectedMcc, spentAmount, answers, calculationResult]);

  return (
    <m.div
      variants={pageVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          minHeight: "100vh",
          bgcolor: "transparent",
          position: "relative",
          overflow: "hidden"
        }}
      >
        <Header />

        <Container
          component="main" id="main"
          maxWidth="lg"
          sx={{
            mt: 4,
            mb: 4,
            px: { xs: 2, sm: 3 },
            flexGrow: 1,
          }}
        >
          {showConfetti && <Confetti />}

          <Stack spacing={4}>
            <PageHeader
                title="Reward Calculator"
                subtitle="Calculate your credit card rewards for specific spends and MCC codes."
            />

            <ErrorAlert message={error} onClose={() => setError(null)} />

            <SignInGate action="calculate your rewards" feature={RateLimitedFeature.CALCULATOR} />

            {!loading && !isFetchingUserData && userCards.length > 0 ? (
              <Paper elevation={2} sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }}>
                <Typography variant="subtitle2" sx={{ mb: 1.5, fontWeight: 600 }}>
                  My Cards
                </Typography>
                <QuickCardSelector
                  userCards={userCards}
                  selectedBank={selectedBank}
                  selectedCard={selectedCard}
                  onSelectCard={handleQuickCardSelect}
                />
              </Paper>
            ) : null}

            {/* On desktop the result sits beside the form, so a change and its effect are both in view */}
            <Box
              sx={{
                display: "grid",
                gap: 4,
                alignItems: "start",
                gridTemplateColumns: { xs: "minmax(0, 1fr)", md: hasResult ? "repeat(2, minmax(0, 1fr))" : undefined },
              }}
            >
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
                  feature={RateLimitedFeature.CALCULATOR}
                  open={limitOpen}
                  onDismiss={() => setLimitOpen(false)}
                  sx={{ mb: 2 }}
                />

                {loading || isFetchingUserData ? (
                  <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
                    <CircularProgress />
                  </Box>
                ) : (
                  <Stack spacing={3}>
                    <Suspense fallback={<Box sx={{ display: "flex", justifyContent: "center", py: 4 }}><CircularProgress /></Box>}>
                      <CalculatorForm
                        selectedBank={selectedBank}
                        selectedCard={selectedCard}
                        selectedMcc={selectedMcc}
                        spentAmount={spentAmount}
                        selectedCurrency={selectedCurrency}
                        additionalInputs={additionalInputs}
                        onBankChange={handleBankChange}
                        onCardChange={handleCardChange}
                        onMccChange={handleMccChange}
                        onSpentAmountChange={handleSpentAmountChange}
                        onCurrencyChange={handleCurrencyChange}
                        onAdditionalInputChange={handleAnswer}
                        onQuestionsLoaded={handleQuestionsLoaded}
                        savedNames={savedNames}
                        onCalculate={handleCalculate}
                        onClear={handleClearAll}
                        onError={handleFormError}
                        onErrorClear={handleFormErrorClear}
                        isLoadingQuestions={isLoadingQuestions}
                        setIsLoadingQuestions={setIsLoadingQuestions}
                        isCalculating={isCalculating}
                        isOutdated={isOutdated}
                      />
                    </Suspense>

                    {isCalculating && (
                      <CalculatingNote
                        detail={`Checking ${selectedBank} ${selectedCard}: ${spendSummary(inputs, selectedMcc)}`}
                        onCancel={() => calculationRef.current?.abort()}
                      />
                    )}

                    {!calculationPerformed ? (
                      <ReportMissingButton onOpen={() => setMissingFormOpen(true)} />
                    ) : null}
                  </Stack>
                )}
              </Paper>

              {hasResult ? (
                <Paper elevation={2} sx={{ p: { xs: 2, sm: 4 }, borderRadius: 2 }}>
                  <OutdatedResultNote
                    message={isOutdated ? outdatedMessage(changes, calculated.inputs, inputs) : ""}
                    backLabel={
                      changes.length === 1 && changes[0] === "amount"
                        ? `Go back to ${formatMoney(calculated.inputs.amount, calculated.inputs.currency)}`
                        : "Go back to the old details"
                    }
                    onBack={handleGoBack}
                  />
                  <Box aria-live="polite" aria-atomic="true">
                    <CalculationResults
                      result={calculationResult}
                      amount={calculated.inputs.amount}
                      currency={calculated.inputs.currency}
                      spend={`${spendSummary(calculated.inputs, calculated.form.mcc)} with ${calculated.form.bank} ${calculated.form.card}`}
                      isLoading={isCalculating}
                      isOutdated={isOutdated}
                    />
                  </Box>
                  {/* These act on the card and spend in the form, so they wait until it matches the
                      result again. Hidden, not removed, to keep a vote already given. */}
                  <Box sx={{ display: changes.length > 0 ? "none" : undefined }}>
                    <FeedbackButtons
                      key={calculationId}
                      calculationId={calculationId}
                    />
                    <ReportIncorrectButton onOpen={() => setIncorrectRewardReportOpen(true)} />
                    <ReferralButton
                      bank={selectedBank}
                      cardName={selectedCard}
                      userCards={userCards}
                      calculationPerformed={calculationPerformed}
                    />
                    {user ? (
                      <AddToMyCardsButton
                        user={user}
                        selectedBank={selectedBank}
                        selectedCard={selectedCard}
                        userCards={userCards}
                        onAddCard={handleAddCard}
                      />
                    ) : null}
                  </Box>
                </Paper>
              ) : null}
            </Box>
          </Stack>
        </Container>
        <SignInDialog
          open={signInOpen}
          onClose={() => setSignInOpen(false)}
          onCancel={() => setSignInOpen(false)}
          title="Sign in to see your rewards"
          message="Your rewards for this spend show once you sign in. It keeps your cards in sync with the ccreward app."
          onGoogleSignIn={() => signInWithGoogle().then(() => setSignInOpen(false), () => {})}
          onAppleSignIn={() => signInWithApple().then(() => setSignInOpen(false), () => {})}
        />

        <MissingBankCardForm
          open={missingFormOpen}
          onClose={() => setMissingFormOpen(false)}
          onSubmitSuccess={(message, severity) =>
            setAlert({ open: true, message, severity: severity || "success" })
          }
        />

        <IncorrectRewardReportForm
          open={incorrectRewardReportOpen}
          onClose={() => setIncorrectRewardReportOpen(false)}
          onSubmitSuccess={(message, severity) =>
            setAlert({ open: true, message, severity: severity || "success" })
          }
          formData={incorrectReportFormData}
        />

        {alert.open && (
          <Alert
            severity={alert.severity}
            onClose={() => setAlert({ ...alert, open: false })}
            action={alert.support && (
              <SupportAction
                subject="Reward Calculator problem"
                details={alert.support}
                onClose={() => setAlert({ ...alert, open: false })}
              />
            )}
            sx={{
              position: "fixed",
              bottom: "calc(var(--consent-banner-space, 0px) + 24px)",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: (theme) => theme.zIndex.snackbar,
              maxWidth: "90%",
              width: "auto",
              boxShadow: (theme) => theme.shadows[8],
            }}
          >
            {alert.message}
          </Alert>
        )}
        <Footer />
      </Box>
    </m.div>
  );
}

export default Calculator;
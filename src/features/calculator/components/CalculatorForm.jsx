"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Autocomplete,
  TextField,
  Button,
  Box,
  Typography,
  CircularProgress,
  Stack,
  useTheme,
  Alert,
} from "@mui/material";
import DynamicCardInputs from "@/shared/components/ui/DynamicCardInputs";
import CurrencyAmountField from "@/shared/components/ui/CurrencyAmountField";
import {
  fetchBanks,
  fetchCards,
  fetchMCC,
  fetchCardQuestions,
} from "@/core/services/api";
import { debounce } from "@/core/utils/functions";
import { isValidAmount } from "@/core/utils/currency";
import PropTypes from "prop-types";
import { useSearchParams } from "next/navigation";
import { useRegion } from "@/core/providers/RegionContext";
import { useAuth } from "@/core/providers/AuthContext";

const CalculatorForm = ({
  selectedBank,
  selectedCard,
  selectedMcc,
  spentAmount,
  selectedCurrency,
  additionalInputs,
  onBankChange,
  onCardChange,
  onMccChange,
  onSpentAmountChange,
  onCurrencyChange,
  onAdditionalInputChange,
  onQuestionsLoaded,
  savedNames,
  onCalculate,
  onClear,
  onError,
  onErrorClear,
  isCalculating = false,
  isOutdated = false,
}) => {
  const theme = useTheme();
  const { region, isInitialized } = useRegion(); // Add isInitialized from RegionContext
  const { user } = useAuth();
  // Requests outlive a render; read the current account
  const userRef = useRef(user);
  userRef.current = user;
  const previousRegion = useRef(null);
  const [banks, setBanks] = useState([]);
  const [cards, setCards] = useState([]);
  const [mccOptions, setMccOptions] = useState([]);
  const [cardQuestions, setCardQuestions] = useState(null);
  const [mccInputValue, setMccInputValue] = useState("");
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const [isLoadingBanks, setIsLoadingBanks] = useState(false);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [isLoadingMcc, setIsLoadingMcc] = useState(false);
  const searchParams = useSearchParams();
  const [isValidating, setIsValidating] = useState(false);
  const [regionError, setRegionError] = useState(false); // Add this state to track region initialization errors


  // One effect loads banks, both on first initialization and on a region switch,
  // so a cold start sends a single banks request. A switch from one region to
  // another (not the first null -> region step) also clears the form.
  useEffect(() => {
    if (!isInitialized) return;
    const previous = previousRegion.current;
    previousRegion.current = region;
    if (previous && previous !== region) {
      onBankChange("");
      onCardChange("");
      setCards([]);
      setCardQuestions(null);
      onMccChange(null); // or the hidden merchant would still count in a calculation
      setMccOptions([]);
      clearMccSearch();
    }
    loadBanks();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only on region/initialization
  }, [region, isInitialized]);

  // Effect for selected bank - now respects region initialization
  useEffect(() => {
    let cancelled = false;
    onErrorClear?.("form");
    if (isInitialized && selectedBank) {
      loadCards(() => cancelled);
    } else {
      setCards([]);
      setIsLoadingCards(false);
    }
    return () => {
      cancelled = true;
    };
  }, [selectedBank, isInitialized]);

  // Effect for selected card - now respects region initialization
  useEffect(() => {
    let cancelled = false;
    onErrorClear?.("form");
    if (isInitialized && selectedBank && selectedCard) {
      loadCardQuestions(() => cancelled);
    } else {
      setCardQuestions(null);
      setIsLoadingQuestions(false);
    }
    return () => {
      cancelled = true;
    };
  }, [selectedBank, selectedCard, isInitialized, user?.uid]); // questions need an account, and saved answers belong to one

  // URL parameter handling - now respects region initialization
  useEffect(() => {

    const validateAndSetBankCard = async () => {
      const bank = searchParams.get('bank');
      const card = searchParams.get('card');

      if (!bank || !card || !isInitialized) return;
      if (selectedBank && selectedCard) return; // Don't revalidate if already set

      setIsValidating(true);
      try {
        // Fetch valid cards for the bank
        const validCards = await fetchCards(bank);

        // Check if the provided card exists for this bank
        const isValidCard = validCards.includes(card);

        if (isValidCard) {
          onBankChange(bank);
          onCardChange(card);
        } else {
          onError?.("Invalid bank or card combination. Please try again.");
          // Clear invalid params from URL without refresh
          const url = new URL(window.location.href);
          url.searchParams.delete("bank");
          url.searchParams.delete("card");
          window.history.replaceState({}, "", url);
        }
      } catch (error) {
        console.error("Error validating bank and card:", error);
        if (error.message?.includes("Region not initialized")) {
          setRegionError(true);
        } else {
          onError?.("Error validating card details. Please try again.");
        }
      } finally {
        setIsValidating(false);
      }
    };

    validateAndSetBankCard();
  }, [
    searchParams,
    selectedBank,
    selectedCard,
    onBankChange,
    onCardChange,
    onError,
    isInitialized,
  ]);

  // Handle amount URL parameter
  useEffect(() => {
    const amount = searchParams.get('amount');
    if (amount && !spentAmount) {
      const parsed = parseFloat(amount);
      if (!isNaN(parsed) && parsed > 0) {
        onSpentAmountChange(parsed.toString());
      }
    }
  }, [searchParams, spentAmount, onSpentAmountChange]);

  const loadBanks = async () => {
    if (!isInitialized) return; // Skip if region not initialized

    setIsLoadingBanks(true);
    try {
      const fetchedBanks = await fetchBanks();
      setBanks(fetchedBanks);
      setRegionError(false); // Clear any previous region errors
    } catch (error) {
      console.error("Error fetching banks:", error);
      if (error.message?.includes("Region not initialized")) {
        setRegionError(true);
      } else {
        onError?.("Failed to load banks. Please try again.");
      }
    } finally {
      setIsLoadingBanks(false);
    }
  };

  // isCancelled: true once the selection has changed, so a late answer is dropped
  const loadCards = async (isCancelled) => {
    if (!isInitialized) return; // Skip if region not initialized

    setIsLoadingCards(true);
    try {
      const fetchedCards = await fetchCards(selectedBank);
      if (isCancelled()) return;
      setCards(fetchedCards);
      setRegionError(false); // Clear any previous region errors
    } catch (error) {
      if (isCancelled()) return;
      console.error("Error fetching cards:", error);
      if (error.message?.includes("Region not initialized")) {
        setRegionError(true);
      } else {
        onError?.("Failed to load cards. Please try again.");
      }
    } finally {
      if (!isCancelled()) setIsLoadingCards(false);
    }
  };

  const loadCardQuestions = async (isCancelled) => {
    if (!isInitialized) return; // Skip if region not initialized

    setIsLoadingQuestions(true);
    try {
      const questions = await fetchCardQuestions(selectedBank, selectedCard);
      if (isCancelled() || questions === null) return; // Replaced by a newer request
      setCardQuestions(questions);
      onQuestionsLoaded(questions, { region, bank: selectedBank, cardName: selectedCard });
      setRegionError(false); // Clear any previous region errors
    } catch (error) {
      if (!isCancelled()) handleQuestionsFetchError(error);
    } finally {
      if (!isCancelled()) setIsLoadingQuestions(false);
    }
  };

  const handleQuestionsFetchError = (error) => {
    if (error.message?.includes("Region not initialized")) {
      setRegionError(true);
    } else if (error.status === 429) {
      onError?.(error.message, "warning");
    } else {
      console.error("Error fetching card questions:", error);
      setCardQuestions(null);
      // Signed out, the panel above the form already asks to sign in
      if (error.status !== 401 || userRef.current) {
        onError?.("Failed to load this card's questions. Please try again.");
      }
    }
  };

  // Only the latest merchant search may change the form
  const latestMccSearch = useRef(0);

  // Drops a running merchant search and the message left by an earlier one
  const startMccSearch = () => {
    onErrorClear?.("mcc");
    return ++latestMccSearch.current;
  };

  const debouncedFetchMCC = useCallback(
    debounce(async (value, searchId) => {
      if (searchId !== latestMccSearch.current) return;
      if (!isInitialized) return; // Skip if region not initialized

      if (value && value.length >= 2) {
        setIsLoadingMcc(true);
        try {
          const mccData = await fetchMCC(value);
          // A newer search took over, or the box was cleared
          if (mccData === null || searchId !== latestMccSearch.current) return;
          setMccOptions(Array.isArray(mccData) ? mccData : []);
          setRegionError(false); // Clear any previous region errors
          setIsLoadingMcc(false);
        } catch (error) {
          if (searchId !== latestMccSearch.current) return;
          console.error("Error fetching MCC data:", error);
          if (error.message?.includes("Region not initialized")) {
            setRegionError(true);
          } else {
            setMccOptions([]);
            // Signed out, the panel above the form already asks to sign in
            if (error.status !== 401 || userRef.current) {
              onError?.(error.message, "error", "mcc");
            }
          }
          setIsLoadingMcc(false);
        }
      } else {
        setMccOptions([]);
        setIsLoadingMcc(false);
      }
    }, 300),
    [onError, isInitialized]
  );

  const handleMccInputChange = (event, newValue) => {
    setMccInputValue(newValue);
    if (isInitialized) {
      debouncedFetchMCC(newValue, startMccSearch());
    }
  };

  const clearMccSearch = () => {
    setMccInputValue("");
    debouncedFetchMCC("", startMccSearch());
  };

  const handleClear = () => {
    clearMccSearch();
    onClear();
  };

  const isCalculateDisabled =
    !isInitialized ||
    regionError ||
    !selectedBank ||
    !selectedCard ||
    !isValidAmount(spentAmount) ||
    isLoadingQuestions ||
    isCalculating;

  // Show loading state when region is not initialized
  if (!isInitialized) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          py: 4,
        }}
      >
        <CircularProgress size={40} />
        <Typography variant="body1" sx={{ mt: 2 }}>
          Initializing region settings...
        </Typography>
      </Box>
    );
  }

  // Show error when region initialization failed
  if (regionError) {
    return (
      <Alert
        severity="error"
        sx={{ my: 2 }}
        action={
          <Button
            color="inherit"
            size="small"
            onClick={() => window.location.reload()}
          >
            Refresh
          </Button>
        }
      >
        Region settings not properly initialized. Please refresh the page to try
        again.
      </Alert>
    );
  }

  return (
    <Stack spacing={3}>
      <Autocomplete
        fullWidth
        options={banks}
        value={selectedBank}
        onChange={(event, newValue) => onBankChange(newValue)}
        loading={isLoadingBanks}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Select a bank"
            required
            slotProps={{
              ...params.slotProps,

              input: {
                ...params.slotProps.input,
                endAdornment: (
                  <>
                    {isLoadingBanks && <CircularProgress size={20} />}
                    {params.slotProps.input.endAdornment}
                  </>
                ),
              }
            }}
          />
        )}
      />
      <Autocomplete
        fullWidth
        options={cards}
        value={selectedCard}
        onChange={(event, newValue) => onCardChange(newValue)}
        disabled={!selectedBank || isLoadingCards}
        loading={isLoadingCards}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Select a card"
            required
            slotProps={{
              ...params.slotProps,

              input: {
                ...params.slotProps.input,
                endAdornment: (
                  <>
                    {isLoadingCards && <CircularProgress size={20} />}
                    {params.slotProps.input.endAdornment}
                  </>
                ),
              }
            }}
          />
        )}
      />
      <Autocomplete
        fullWidth
        options={mccOptions}
        value={selectedMcc}
        onChange={(event, newValue) => onMccChange(newValue)}
        inputValue={mccInputValue}
        onInputChange={handleMccInputChange}
        loading={isLoadingMcc}
        getOptionLabel={(option) => `${option.mcc} - ${option.name}`}
        renderOption={(props, option) => (
          <li {...props}>
            <Box>
              <Typography variant="body1">
                {option.mcc} - {option.name}
              </Typography>
              {option.knownMerchants?.length > 0 && (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  Known merchants: {option.knownMerchants.join(", ")}
                </Typography>
              )}
            </Box>
          </li>
        )}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Search MCC, Merchant Category, or Known Merchants"
            slotProps={{
              ...params.slotProps,

              input: {
                ...params.slotProps.input,
                endAdornment: (
                  <>
                    {isLoadingMcc && <CircularProgress size={20} />}
                    {params.slotProps.input.endAdornment}
                  </>
                ),
              }
            }}
          />
        )}
        filterOptions={(options) => options} // Disable client-side filtering
        noOptionsText={
          mccInputValue.length < 2
            ? "Type at least 2 characters to search"
            : "No options found"
        }
      />
      <CurrencyAmountField
        currency={selectedCurrency}
        onCurrencyChange={onCurrencyChange}
        amount={spentAmount}
        onAmountChange={onSpentAmountChange}
        disabled={isCalculating}
      />
      {isLoadingQuestions ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
          <CircularProgress />
        </Box>
      ) : (
        cardQuestions && (
          <DynamicCardInputs
            cardConfig={cardQuestions}
            onChange={onAdditionalInputChange}
            currentInputs={additionalInputs}
            selectedMcc={selectedMcc}
            savedNames={savedNames}
          />
        )
      )}
      <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mt: 2 }}>
        <Button
          variant="contained"
          onClick={onCalculate}
          disabled={isCalculateDisabled}
          sx={{ flex: 1, height: 48 }}
        >
          {isCalculating ? (
            <CircularProgress size={24} color="inherit" />
          ) : (
            isOutdated ? "Calculate again" : "Calculate"
          )}
        </Button>
        <Button
          variant="outlined"
          onClick={handleClear}
          sx={{ flex: 1, height: 48 }}
        >
          Clear
        </Button>
      </Stack>
    </Stack>
  );
};

CalculatorForm.propTypes = {
  selectedBank: PropTypes.string,
  selectedCard: PropTypes.string,
  selectedMcc: PropTypes.shape({
    mcc: PropTypes.string,
    name: PropTypes.string,
  }),
  spentAmount: PropTypes.string,
  selectedCurrency: PropTypes.string,
  additionalInputs: PropTypes.object,
  onBankChange: PropTypes.func.isRequired,
  onCardChange: PropTypes.func.isRequired,
  onMccChange: PropTypes.func.isRequired,
  onSpentAmountChange: PropTypes.func.isRequired,
  onCurrencyChange: PropTypes.func.isRequired,
  onAdditionalInputChange: PropTypes.func.isRequired,
  onQuestionsLoaded: PropTypes.func.isRequired,
  savedNames: PropTypes.instanceOf(Set),
  onCalculate: PropTypes.func.isRequired,
  onClear: PropTypes.func.isRequired,
  onError: PropTypes.func,
  onErrorClear: PropTypes.func,
  isCalculating: PropTypes.bool,
  isOutdated: PropTypes.bool,
};

export default CalculatorForm;

// src/features/transfer-calculator/components/TransferCalculator.jsx
"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Box,
  Container,
  Typography,
  Alert,
  Stack,
  useTheme,
  CircularProgress,
  Autocomplete,
  TextField,
  Button,
  InputAdornment,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
  IconButton,
} from "@mui/material";
import Image from "next/image";
import {
  Flight as FlightIcon,
  Hotel as HotelIcon,
  AccessTime as AccessTimeIcon,
  Clear as ClearIcon,
  SwapHoriz as SwapHorizIcon,
} from "@mui/icons-material";
import { useAuth } from "@/core/providers/AuthContext";
import SignInButtons from "@/shared/components/auth/SignInButtons";
import { calculationErrorMessage, calculationSupport } from "@/core/utils/apiErrors";
import CalculatingNote from "@/shared/components/ui/CalculatingNote";
import SupportAction from "@/shared/components/ui/SupportAction";
import RowsSkeleton from "@/shared/components/ui/RowsSkeleton";
import { useRegion } from "@/core/providers/RegionContext";
import { useRegionRequests } from "@/core/hooks/useRegionRequests";
import { getUserCards } from "@/core/services/api";
import {
  fetchBanks,
  fetchCards,
  calculateTransferPartners,
} from "@/core/services/api";
import QuickCardSelector from "@/shared/components/ui/QuickCardSelector";
import useUsageLimit from "@/core/hooks/useUsageLimit";
import { RateLimitedFeature } from "@/core/services/usageLimitService";
import UsageRemainingBadge from "@/shared/components/ui/UsageRemainingBadge";
import LimitReachedCard from "@/shared/components/ui/LimitReachedCard";
import Header from "@/shared/components/layout/Header";
import Footer from "@/shared/components/layout/Footer";
import PageHeader from "@/shared/components/layout/PageHeader";
import { getCurrencySymbol } from "@/core/utils";
import { m, AnimatePresence } from "framer-motion";
import {
  useAnalytics,
  usePagePerformance,
  useFormTracking,
} from "@/core/hooks/useAnalytics";
import usePartnerLogos from "@/core/hooks/usePartnerLogos";
import TransferPartnerGrid from "./TransferPartnerGrid";
import TransferRouteFinder from "./TransferRouteFinder";
import { buildCloudflareImageUrl } from "@/core/utils/cloudflareImages";

const pageVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 260,
      damping: 20,
    },
  },
  exit: {
    opacity: 0,
    y: -20,
    transition: { duration: 0.3 },
  },
};

// Whole numbers from 1 up, digits only: Number() alone also reads "0x10" and "1e3".
// NaN for anything else.
const parsePoints = (text) => {
  const value = /^\d+$/.test(text.trim()) ? Number(text) : NaN;
  return Number.isSafeInteger(value) && value > 0 ? value : NaN;
};

const TransferCalculator = () => {
  const theme = useTheme();
  const { region, isInitialized } = useRegion();
  const { user, isAuthenticated, loading, signInWithGoogle, signInWithApple } = useAuth();
  const { remaining, limit, canUse } =
    useUsageLimit(RateLimitedFeature.TRANSFERS);
  const [limitOpen, setLimitOpen] = useState(false);

  const [alert, setAlert] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  // Analytics
  const { trackButtonClick, trackFeatureUsage, trackConversion } =
    useAnalytics();
  const { recordCustomMetric } = usePagePerformance("transfer-calculator");
  const { trackFormStart, trackFormSubmission } = useFormTracking(
    "transfer-calculator"
  );

  // My Cards State
  const [userCards, setUserCards] = useState([]);

  // Form State
  const [selectedBank, setSelectedBank] = useState("");
  const [selectedCard, setSelectedCard] = useState("");
  const [points, setPoints] = useState("");
  const [banks, setBanks] = useState([]);
  const [cards, setCards] = useState([]);

  // Loading State
  const [isLoadingBanks, setIsLoadingBanks] = useState(false);
  const [isLoadingCards, setIsLoadingCards] = useState(false);
  const [isCalculating, setIsCalculating] = useState(false);
  // The calculation under way, for its Cancel button
  const calculationRef = useRef(null);

  // Result State
  const [calculationResult, setCalculationResult] = useState(null);

  // Logo State
  const { logos, isLoadingLogos, logosError } = usePartnerLogos();

  useEffect(() => {
    trackFeatureUsage("transfer_calculator_loaded", { region });
    trackFormStart();
  }, [trackFeatureUsage, trackFormStart, region]);

  useEffect(() => {
    if (!user || loading || !region) return;
    let cancelled = false;
    // Drop the previous region's cards while this region's load
    setUserCards([]);
    getUserCards(region.toLowerCase())
      .then((cards) => {
        if (!cancelled) setUserCards(cards);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, loading, region]);

  const handleQuickCardSelect = useCallback((bank, cardName) => {
    setSelectedBank(bank);
    setSelectedCard(cardName);
    setCalculationResult(null);
  }, []);

  // Bank, card and result belong to one region: clear them on a switch, but not when the
  // region first becomes known (a link may have selected a card)
  const startRequest = useRegionRequests();
  const previousRegionRef = useRef(null);
  useEffect(() => {
    const previousRegion = previousRegionRef.current;
    previousRegionRef.current = region;
    if (!previousRegion || previousRegion === region) return;
    setSelectedBank("");
    setSelectedCard("");
    setBanks([]);
    setCards([]);
    setCalculationResult(null);
    setIsCalculating(false);
  }, [region]);

  // Handle URL parameters for deep linking
  useEffect(() => {
    if (!isInitialized) return;

    const params = new URLSearchParams(window.location.search);
    const bankParam = params.get("bank");
    const cardParam = params.get("card");
    const pointsParam = params.get("points");

    if (pointsParam && !points) {
      const parsed = parsePoints(pointsParam);
      if (!Number.isNaN(parsed)) {
        setPoints(parsed.toString());
      }
    }

    if (bankParam && !selectedBank) {
      const isStale = startRequest();
      const applyDeepLinkParams = async () => {
        try {
          const fetchedBanks = await fetchBanks();
          if (isStale()) return;
          if (fetchedBanks.includes(bankParam)) {
            setSelectedBank(bankParam);

            if (cardParam) {
              const fetchedCards = await fetchCards(bankParam);
              if (isStale()) return;
              if (fetchedCards.includes(cardParam)) {
                setCards(fetchedCards);
                setSelectedCard(cardParam);
              }
            }
          }
        } catch (error) {
          console.error("Error applying deep link params:", error);
        }
      };
      applyDeepLinkParams();
    }
  }, [isInitialized]);

  // Load banks when region is initialized
  useEffect(() => {
    let cancelled = false;
    const loadBanks = async () => {
      if (isInitialized) {
        setIsLoadingBanks(true);
        try {
          const fetchedBanks = await fetchBanks();
          if (!cancelled) setBanks(fetchedBanks);
        } catch (error) {
          if (!cancelled) showAlert("Failed to load banks. Please try again.", "error");
        } finally {
          if (!cancelled) setIsLoadingBanks(false);
        }
      }
    };
    loadBanks();
    return () => {
      cancelled = true;
    };
  }, [isInitialized, region]);

  // Load cards when bank changes
  useEffect(() => {
    let cancelled = false;
    const loadCards = async () => {
      if (selectedBank && isInitialized) {
        setIsLoadingCards(true);
        setCards([]);
        try {
          const fetchedCards = await fetchCards(selectedBank);
          if (!cancelled) setCards(fetchedCards);
        } catch (error) {
          if (!cancelled) showAlert("Failed to load cards. Please try again.", "error");
        } finally {
          if (!cancelled) setIsLoadingCards(false);
        }
      } else {
        setIsLoadingCards(false);
      }
    };
    loadCards();
    return () => {
      cancelled = true;
    };
  }, [selectedBank, isInitialized, region]);

  const showAlert = (message, severity = "info", support = null) => {
    setAlert({ open: true, message, severity, support });
  };

  const handleBankChange = (event, newValue) => {
    setSelectedBank(newValue || "");
    setSelectedCard("");
    setCards([]);
    setCalculationResult(null);
  };

  const handleCardChange = (event, newValue) => {
    setSelectedCard(newValue || "");
    setCalculationResult(null);
  };

  const handlePointsChange = (event) => {
    setPoints(event.target.value);
  };

  const amount = parsePoints(points);
  const invalidPoints = points !== "" && Number.isNaN(amount);

  const handleCalculate = async () => {
    if (invalidPoints) {
      showAlert("Enter a positive whole number of points.", "error");
      return;
    }

    if (!selectedBank || !selectedCard || !points || !region) {
      showAlert(
        "Please select a bank, card, and enter points amount.",
        "error"
      );
      return;
    }

    if (!isAuthenticated()) {
      showAlert("Please sign in to use the transfer calculator.", "warning");
      return;
    }

    // Usage limit guard
    if (!canUse) {
      setLimitOpen(true);
      return;
    }

    setIsCalculating(true);
    const isStale = startRequest();
    setCalculationResult(null);
    const controller = new AbortController();
    calculationRef.current = controller;
    trackButtonClick("calculate_transfers", {
      bank: selectedBank,
      card: selectedCard,
      points: amount,
      region,
    });

    try {
      const result = await calculateTransferPartners({
        bank: selectedBank,
        card: selectedCard,
        points: amount,
        // Also return other programs and partners reachable via another program
        include_indirect: true,
      }, controller.signal);
      if (isStale() || !result) return; // null: cancelled
      setCalculationResult(result);
      trackFormSubmission(true);
      trackConversion("transfer_calculation", amount);
      recordCustomMetric("transfer_partners_found", result.total_partners);
    } catch (error) {
      if (isStale()) return;
      console.error("Error calculating transfers:", error);
      if (error.limitReached) {
        setLimitOpen(true);
      } else if (error.response?.data?.code === "NO_TRANSFER_CURRENCY") {
        showAlert(
          "The selected card does not have a transferable points currency.",
          "info"
        );
      } else {
        // Handle other errors
        showAlert(
          calculationErrorMessage(error, "Error calculating transfers. Please try again."),
          "error",
          calculationSupport(error)
        );
      }
      trackFormSubmission(false, error.message);
    } finally {
      if (!isStale()) setIsCalculating(false);
    }
  };

  const partnerTypeIcon = (type, props) => {
    if (type === "airline") return <FlightIcon {...props} />;
    if (type === "hotel") return <HotelIcon {...props} />;
    return <SwapHorizIcon {...props} />;
  };

  const defaultListTitle = { airline: "Airlines", hotel: "Hotels", other: "Other Programs" };

  const renderPartnerList = (partners, type, title = defaultListTitle[type]) => {
    // Get currency from the API response, fallback to region
    const currency = calculationResult?.value_currency || region;
    return (
      <List
        subheader={
          <Typography
            variant="h6"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              my: 2,
            }}
          >
            {partnerTypeIcon(type)}
            {title} ({partners.length})
          </Typography>
        }
      >
        {partners.map((partner) => {
          // --- LOGO LOGIC ---
          let logoId = null;
          if (type === "airline" && partner.iata) {
            logoId = logos.airline[partner.iata];
          } else if (type === "hotel" && partner.brand_name) {
            // Try to find a match by checking if the brand_name includes a key
            const hotelKey = Object.keys(logos.hotel).find((key) =>
              partner.brand_name.toLowerCase().includes(key)
            );
            if (hotelKey) {
              logoId = logos.hotel[hotelKey];
            }
          } else if (type === "other" && partner.brand_name) {
            logoId = logos.other?.[partner.brand_name.toLowerCase()];
          }
          // --- END LOGO LOGIC ---

          return (
            <Paper
              key={partner.partner_name}
              elevation={2}
              sx={{ mb: 2, borderRadius: 2, overflow: "hidden" }}
            >
              <ListItem
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 2,
                  p: 2,
                  alignItems: "center",
                }}
              >
                <ListItemIcon sx={{ minWidth: 50, mr: { xs: 0, sm: 1 } }}>
                  {isLoadingLogos ? (
                    <CircularProgress size={24} />
                  ) : logoId ? (
                    <Image
                      src={buildCloudflareImageUrl(logoId, "public")}
                      alt={`${partner.brand_name} logo`}
                      width={40}
                      height={40}
                      unoptimized
                      style={{ objectFit: "contain" }}
                    />
                  ) : (
                    <Box
                      sx={{
                        width: 40,
                        height: 40,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {partnerTypeIcon(type, { color: "action" })}
                    </Box>
                  )}
                </ListItemIcon>

                <Box sx={{ flex: "1 1 200px" }}>
                  <Typography variant="body1" sx={{
                    fontWeight: "bold"
                  }}>
                    {partner.brand_name} ({partner.partner_name})
                  </Typography>
                  <Typography variant="body2" sx={{
                    color: "text.secondary"
                  }}>
                    {new Intl.NumberFormat().format(partner.partner_points_received)} points
                  </Typography>
                  {partner.via?.length > 0 && (
                    <Typography variant="body2" sx={{
                      color: "text.secondary"
                    }}>
                      via {partner.via.map((step) => step.partner_name).join(" → ")}
                    </Typography>
                  )}
                </Box>
                <Box sx={{ flex: "1 1 150px" }}>
                  <Typography variant="body2" sx={{
                    color: "text.secondary"
                  }}>
                    Est. Value:{" "}
                    <Typography component="span" sx={{
                      fontWeight: "bold"
                    }}>
                      {getCurrencySymbol(currency)}
                      {new Intl.NumberFormat(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }).format(partner.estimated_value)}
                    </Typography>
                  </Typography>
                  <Typography variant="body2" sx={{
                    color: "text.secondary"
                  }}>
                    Value/Point:{" "}
                    <Typography component="span" sx={{
                      fontWeight: "bold"
                    }}>
                      {getCurrencySymbol(currency)}
                      {partner.value_per_point.toFixed(2)}
                    </Typography>
                  </Typography>
                </Box>
                <Box
                  sx={{
                    flex: "1 1 150px",
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                  }}
                >
                  <AccessTimeIcon fontSize="small" color="action" />
                  <Typography variant="body2" sx={{
                    color: "text.secondary"
                  }}>
                    {partner.transfer_time_display}
                  </Typography>
                </Box>
              </ListItem>
            </Paper>
          );
        })}
      </List>
    );
  };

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
        {/* --- MODIFICATION START --- */}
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
            maxWidth="md"
            sx={{ mt: 4, mb: 4, flexGrow: 1 }}
          >
          {/* --- MODIFICATION END --- */}
            <Stack spacing={4}>
            <PageHeader
                title="Transfer Partner Calculator"
                subtitle="Calculate point transfers to airline and hotel partners."
            />

            {userCards.length > 0 && (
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
            )}

            <Paper elevation={2} sx={{ p: { xs: 2, sm: 4 }, borderRadius: 2 }}>
              {user && (
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
                  <UsageRemainingBadge remaining={remaining} limit={limit} />
                </Box>
              )}
              <LimitReachedCard
                feature={RateLimitedFeature.TRANSFERS}
                open={limitOpen}
                onDismiss={() => setLimitOpen(false)}
                sx={{ mb: 2 }}
              />
              <Stack spacing={3}>
                <Autocomplete
                  fullWidth
                  options={banks}
                  getOptionLabel={(option) => option}
                  value={selectedBank || null}
                  onChange={handleBankChange}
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
                  getOptionLabel={(option) => option}
                  value={selectedCard || null}
                  onChange={handleCardChange}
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
                <TextField
                  fullWidth
                  label="Points to Transfer"
                  // Not type="number": browsers report malformed drafts ("1e", "-") as "",
                  // which hides them from validation and from the clear button.
                  type="text"
                  value={points}
                  onChange={handlePointsChange}
                  onBlur={() => {
                    if (points && !invalidPoints) setPoints(String(amount));
                  }}
                  error={invalidPoints}
                  helperText={invalidPoints ? "Enter a positive whole number of points." : undefined}
                  required
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">Pts</InputAdornment>
                      ),
                      endAdornment: points && (
                        <InputAdornment position="end">
                          <IconButton
                            aria-label="clear points"
                            onClick={() => setPoints("")}
                            edge="end"
                            size="small"
                          >
                            <ClearIcon />
                          </IconButton>
                        </InputAdornment>
                      ),
                      inputProps: {
                        inputMode: "numeric",
                      },
                    }
                  }}
                />
                <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                  <Button
                    variant="contained"
                    onClick={handleCalculate}
                    disabled={
                      isCalculating || !isAuthenticated() || !isInitialized
                    }
                    sx={{ flex: 1, height: 48 }}
                  >
                    {isCalculating ? (
                      <CircularProgress size={24} color="inherit" />
                    ) : (
                      "Calculate Transfers"
                    )}
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={() => {
                      setSelectedBank("");
                      setSelectedCard("");
                      setPoints("");
                      setCards([]);
                      setCalculationResult(null);
                    }}
                    sx={{ flex: 1, height: 48 }}
                  >
                    Clear
                  </Button>
                </Stack>
                {isCalculating && (
                  <CalculatingNote
                    title="Finding transfer partners…"
                    detail={`Checking ${selectedBank} ${selectedCard}`}
                    onCancel={() => calculationRef.current?.abort()}
                  />
                )}
                {!isAuthenticated() && (
                  <Alert severity="info" sx={{ "& .MuiAlert-message": { width: "100%" } }}>
                    Sign in to calculate transfer partners.
                    <Box sx={{ mt: 1.5, maxWidth: 360 }}>
                      <SignInButtons
                        onGoogleSignIn={signInWithGoogle}
                        onAppleSignIn={signInWithApple}
                        fullWidth
                        size="medium"
                      />
                    </Box>
                  </Alert>
                )}
              </Stack>
            </Paper>

            {logosError && (
              <Alert severity="warning" sx={{ mt: 2 }}>
                Could not load all partner logos.
              </Alert>
            )}

            {isCalculating && !calculationResult && <RowsSkeleton />}

            {calculationResult && (
              <Box>
                <Typography variant="h5" gutterBottom>
                  Transfer Partners for{" "}
                  {new Intl.NumberFormat().format(calculationResult.points_available)}{" "}
                  {calculationResult.card_currency}
                </Typography>

                <AnimatePresence>
                  {calculationResult.airlines?.length > 0 && (
                    <m.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.2 }}
                    >
                      {renderPartnerList(calculationResult.airlines, "airline")}
                    </m.div>
                  )}
                  {calculationResult.hotels?.length > 0 && (
                    <m.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.4 }}
                    >
                      {renderPartnerList(calculationResult.hotels, "hotel")}
                    </m.div>
                  )}
                  {calculationResult.indirect_airlines?.length > 0 && (
                    <m.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.5 }}
                    >
                      {renderPartnerList(calculationResult.indirect_airlines, "airline", "Airlines via Other Programs")}
                    </m.div>
                  )}
                  {calculationResult.indirect_hotels?.length > 0 && (
                    <m.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.6 }}
                    >
                      {renderPartnerList(calculationResult.indirect_hotels, "hotel", "Hotels via Other Programs")}
                    </m.div>
                  )}
                  {calculationResult.others?.length > 0 && (
                    <m.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.7 }}
                    >
                      {renderPartnerList(calculationResult.others, "other")}
                    </m.div>
                  )}
                </AnimatePresence>

                {calculationResult.total_partners === 0 &&
                  !calculationResult.indirect_airlines?.length &&
                  !calculationResult.indirect_hotels?.length &&
                  !calculationResult.others?.length && (
                  <Alert severity="info" sx={{ mt: 2 }}>
                    No transfer partners found for this card.
                  </Alert>
                )}
              </Box>
            )}

            <TransferRouteFinder />
          </Stack>
           {/* Add the TransferPartnerGrid here */}
          <Box sx={{ mt: 8 }}>
            <TransferPartnerGrid />
          </Box>
          </Container>
        )}

        {alert.open && (
          <Alert
            severity={alert.severity}
            onClose={() => setAlert({ ...alert, open: false })}
            action={alert.support && (
              <SupportAction
                subject="Transfer Calculator problem"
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
};

export default TransferCalculator;

"use client";
// src/features/top-cards/components/TopCardsPage.jsx - Enhanced with Analytics
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/core/providers/AuthContext";
import { blockedSignInMessage } from "@/core/utils/authErrors";
import Header from "@/shared/components/layout/Header";
import Footer from "@/shared/components/layout/Footer";
import SignInDialog from "@/shared/components/auth/SignInDialog";
import useCardImagesData from "@/core/hooks/useCardImagesData";
import useCardCategories, {
  getCardsForCategory,
} from "@/core/hooks/useCardCategories";
import CardComparisonTable from "@/features/card/components/CardComparisonTable";
import TopCardsGrid from "./TopCardsGrid";
import { categoryPath } from "@/core/utils/slug";
import {
  Box,
  Container,
  Typography,
  Link as MuiLink,
  Select,
  MenuItem,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  useMediaQuery,
  useTheme,
  CircularProgress,
} from "@mui/material";
import { useRegion } from "@/core/providers/RegionContext";
import { m } from "framer-motion";

// Add analytics imports
import {
  useAnalytics,
  usePagePerformance,
  useEngagementTracking,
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

// Rebuilt by ccreward-r2/scripts/new_cards_category.js from each card's added date
const NEW_CATEGORY = "Newly Added";

const ALL_CATEGORIES = [
  "Newly Added",
  "Bill Payments & Tax",
  "Business Spends",
  "Car Rental",
  "Contactless / Mobile Pay",
  "Education",
  "Entertainment",
  "EV Charging",
  "Flights",
  "Food & Dining",
  "Food Delivery",
  "Government/Tax",
  "Groceries",
  "Healthcare & Medical",
  "Hotels",
  "Insurance",
  "International Spends",
  "Jewellery",
  "Offline Shopping",
  "Online Shopping",
  "Petrol",
  "Pharmacies",
  "Quick Commerce",
  "Railways / IRCTC",
  "Rent",
  "Ride-hailing & Public Transport",
  "Singapore Airlines & Scoot",
  "Telco & Streaming",
  "Travel & Transportation",
  "UPI / RuPay on UPI",
  "Utility Bill",
  "Wallet Loading",
];

const TopCardsPage = ({ initialCategories, initialCardImages, initialCategory = "", initialRegion = null, comparison = null, categoryLinks = [], featureLinks = [] }) => {
  const router = useRouter();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const isTablet = useMediaQuery(theme.breakpoints.down("md"));
  const { user, signInWithGoogle, signInWithApple } = useAuth();
  const { region: currentRegion } = useRegion(); // Get current region from context

  // Analytics hooks
  const { trackButtonClick, trackFeatureUsage, trackEvent, trackNavigation } =
    useAnalytics();
  const { recordCustomMetric } = usePagePerformance("top-cards");
  const { trackCustomEngagement } = useEngagementTracking();
  const { trackComponentError } = useComponentAnalytics("TopCardsPage");

  const [category, setCategory] = useState(initialCategory || "");
  const [openDialog, setOpenDialog] = useState(false);
  const [selectedCard, setSelectedCard] = useState(null);
  const [alert, setAlert] = useState({
    open: false,
    message: "",
    severity: "success",
  });
  const { cardImagesData, isLoading: isLoadingCardImages } =
    useCardImagesData(initialCardImages, initialRegion);
  const {
    categories: categoriesData,
    isLoading: isLoadingCategories,
    error: categoriesError,
  } = useCardCategories(initialCategories, initialRegion);
  // Only offer categories the current region has data (and a generated route) for.
  // categoriesData follows the context region, so switching IN → SG drops IN-only
  // categories that would push a /sg/top-cards/... URL with no route.
  const categories = ALL_CATEGORIES.filter((cat) => cat in (categoriesData || {}));
  // Comparison and category links are built for the page's own region. The region selector
  // changes region without navigating, so hide them when it no longer matches.
  const isPageRegion = !currentRegion || currentRegion.toLowerCase() === initialRegion?.toLowerCase();
  // Also hidden while the dropdown navigates to another category
  const pageComparison = isPageRegion && category === initialCategory ? comparison : null;
  const [isValidating, setIsValidating] = useState(false);

  // Track page load
  useEffect(() => {
    trackFeatureUsage("top_cards_page_loaded", {
      user_authenticated: !!user,
      device_type: isMobile ? "mobile" : isTablet ? "tablet" : "desktop",
      initial_category: initialCategory,
    });

    recordCustomMetric("page_load_time", performance.now());
  }, [trackFeatureUsage, recordCustomMetric, user, isMobile, isTablet, initialCategory]);

  // Validate category helper function
  const isValidCategory = (cat) => categories.includes(cat);

  // Handle URL category parameter with analytics (Legacy support or direct query param usage)
  useEffect(() => {
    // Only check params if no initialCategory was provided (meaning we are on the index page)
    // and we haven't selected a category yet.
    if (!initialCategory && !category) {
      const validateAndSetCategory = async () => {
        setIsValidating(true);
        try {
          // Read in the effect (client only): useSearchParams() would opt the
          // whole page out of server rendering.
          const queryCategory = new URLSearchParams(window.location.search).get('category');

          if (queryCategory) {
            const decodedCategory = decodeURIComponent(queryCategory);

            trackEvent("category_url_parameter_detected", {
              category: decodedCategory,
              is_valid: isValidCategory(decodedCategory),
            });

            if (isValidCategory(decodedCategory)) {
              setCategory(decodedCategory);

              trackEvent("category_set_from_url", {
                category: decodedCategory,
              });
            } else {
              trackComponentError("invalid_category_in_url", {
                invalid_category: decodedCategory,
                valid_categories: categories,
              });

              setAlert({
                open: true,
                message: "Invalid category specified. Showing all categories.",
                severity: "warning",
              });
              // Redirect to clean index if invalid
              router.replace(`/${currentRegion.toLowerCase()}/top-cards`);
            }
          }
        } catch (error) {
          trackComponentError("category_validation_error", {
            error_message: error.message,
          });

          console.error("Error validating category:", error);
          setAlert({
            open: true,
            message: "Error processing category. Please try again.",
            severity: "error",
          });
        } finally {
          setIsValidating(false);
        }
      };

      validateAndSetCategory();
    }
  }, [trackEvent, trackComponentError, initialCategory, category, currentRegion]);

  // Update URL when category changes
  // We handle navigation in handleCategoryChange now to prevent cycle, 
  // or checks if category matches current URL to avoid redundant pushes.
  // BUT: if we want to change URL when `category` state changes (e.g. from UI), we do it here.
  // However, explicit navigation is often cleaner. Let's do it in handleCategoryChange.

  const getCardsWithImages = (categoryName) => {
    if (!categoriesData) return [];
    const categoryCards = getCardsForCategory(categoryName, categoriesData);
    return categoryCards.map((card) => {
      const cardImage = cardImagesData.find(
        (img) =>
          img.bank.toLowerCase() === card.bank.toLowerCase() &&
          img.cardName.toLowerCase() === card.cardName.toLowerCase()
      );
      return {
        ...card,
        image: cardImage?.id,
        orientation: cardImage?.orientation,
      };
    });
  };

  const handleCategoryChange = (event) => {
    const newCategory = event.target.value;

    trackButtonClick("category_dropdown_change", {
      old_category: category,
      new_category: newCategory,
      category_valid: isValidCategory(newCategory),
    });

    trackCustomEngagement("category_selection", {
      category: newCategory,
      source: "dropdown",
    });

    if (isValidCategory(newCategory)) {
      setCategory(newCategory);

      // Track category analytics
      if (categoriesData && categoriesData[newCategory]) {
        const categoryCards = getCardsForCategory(newCategory, categoriesData);
        trackEvent("category_selected", {
          category: newCategory,
          cards_available: categoryCards.length,
          selection_method: "dropdown",
        });
      }

      // Navigate to the new static route
      const newPath = categoryPath(currentRegion, newCategory);
      trackNavigation(newPath, "category_filter");
      router.push(newPath);

    } else {
      trackComponentError("invalid_category_selected", {
        invalid_category: newCategory,
      });

      setAlert({
        open: true,
        message: "Invalid category selected.",
        severity: "error",
      });
    }
  };

  const handleCardClick = (bank, cardName) => {
    trackButtonClick("card_click_from_top_cards", {
      bank,
      card_name: cardName,
      category: category || "all",
      user_authenticated: !!user,
      device_type: isMobile ? "mobile" : "desktop",
    });

    if (user) {
      trackNavigation(
        `/calculator?bank=${bank}&card=${cardName}`,
        "card_selection"
      );
      router.push(`/calculator?bank=${bank}&card=${cardName}`);
    } else {
      trackEvent("sign_in_required_for_card", {
        bank,
        card_name: cardName,
        source: "top_cards_page",
      });

      setSelectedCard({ bank, cardName });
      setOpenDialog(true);
    }
  };

  const handleCloseDialog = () => {
    trackButtonClick("sign_in_dialog_close", {
      selected_card: selectedCard
        ? `${selectedCard.bank} ${selectedCard.cardName}`
        : "none",
    });

    setOpenDialog(false);
    setSelectedCard(null);
  };

  const handleSignInWith = async (signInMethod, methodName) => {
    trackButtonClick("sign_in_from_top_cards", {
      method: methodName,
      selected_card: selectedCard
        ? `${selectedCard.bank} ${selectedCard.cardName}`
        : "none",
      category: category || "all",
    });

    try {
      await signInMethod();

      if (selectedCard) {
        trackNavigation(
          `/calculator?bank=${selectedCard.bank}&card=${selectedCard.cardName}`,
          "post_signin_redirect"
        );
        router.push(
          `/calculator?bank=${selectedCard.bank}&card=${selectedCard.cardName}`
        );
      }

      trackEvent("sign_in_success_top_cards", {
        method: methodName,
        selected_card: selectedCard
          ? `${selectedCard.bank} ${selectedCard.cardName}`
          : "none",
      });
    } catch (error) {
      trackComponentError("sign_in_failed_top_cards", {
        error_message: error.message,
        method: methodName,
        selected_card: selectedCard
          ? `${selectedCard.bank} ${selectedCard.cardName}`
          : "none",
      });

      // AuthProvider already shows why a blocked sign-in was refused
      if (!blockedSignInMessage(error)) {
        setAlert({
          open: true,
          message: "Failed to sign in. Please try again.",
          severity: "error",
        });
      }
    }
  };

  const isLoading = isLoadingCategories || isLoadingCardImages || isValidating;
  const categoryCards = category ? getCardsWithImages(category) : [];

  // Track category performance
  useEffect(() => {
    if (category && categoryCards.length > 0) {
      recordCustomMetric("category_cards_loaded", categoryCards.length);

      trackEvent("category_cards_displayed", {
        category,
        cards_count: categoryCards.length,
        load_time: performance.now(),
      });
    }
  }, [category, categoryCards.length, recordCustomMetric, trackEvent]);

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
          category: category || "all",
          cards_visible: categoryCards.length,
        });
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [category, categoryCards.length, trackCustomEngagement]);

  if (categoriesError) {
    trackComponentError("categories_load_error", {
      error_message: categoriesError.message,
    });

    return (
      <Box
        sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}
      >
        <Header />
        <Container component="main" id="main" sx={{ py: 4, flexGrow: 1 }}>
          <Alert severity="error">
            Error loading categories. Please try again later.
          </Alert>
        </Container>
        <Footer />
      </Box>
    );
  }

  return (
    <m.div
      variants={pageVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
    >
      <Box
        sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}
      >
        <Header />

        <Container component="main" id="main" sx={{ py: 4, flexGrow: 1 }}>
          <Typography
            variant="h4"
            component="h1"
            sx={{
              fontWeight: "bold",
              mb: pageComparison ? 1 : 4,
              fontSize: { xs: "1.75rem", sm: "2.125rem" },
            }}
          >
            {category === NEW_CATEGORY
              ? "Newly Added Credit Cards"
              : category ? `Best Credit Cards for ${category}` : "Top Cards by Category"}
          </Typography>

          {pageComparison && (
            <Typography sx={{ color: "text.secondary", mb: 4 }}>{pageComparison.summary}</Typography>
          )}

          <Select
            inputProps={{ "aria-label": "Payment category" }}
            value={category}
            onChange={handleCategoryChange}
            displayEmpty
            fullWidth
            sx={{ mb: 4 }}
          >
            <MenuItem value="" disabled>
              Select a payment category
            </MenuItem>
            {categories.map((cat) => (
              <MenuItem key={cat} value={cat}>
                {cat}
              </MenuItem>
            ))}
          </Select>

          {/* Index page: plain links, since the dropdown gives crawlers nothing to follow */}
          {!category && isPageRegion && categoryLinks.length > 0 && (
            <Box
              component="ul"
              sx={{
                listStyle: "none",
                p: 0,
                m: 0,
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" },
                gap: 2,
              }}
            >
              {categoryLinks.map(({ name, url, topPick }) => (
                <Box
                  component="li"
                  key={url}
                  sx={{ p: 2, borderRadius: 2, border: "1px solid", borderColor: "divider" }}
                >
                  <MuiLink component={Link} href={url} underline="hover" sx={{ fontWeight: 600 }}>
                    {name}
                  </MuiLink>
                  {topPick && (
                    <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
                      Top pick: {topPick}
                    </Typography>
                  )}
                </Box>
              ))}
            </Box>
          )}

          {!category && isPageRegion && featureLinks.length > 0 && (
            <Box component="section" aria-labelledby="cards-by-feature" sx={{ mt: 5 }}>
              <Typography id="cards-by-feature" variant="h5" component="h2" sx={{ mb: 2 }}>
                Cards by feature
              </Typography>
              <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1 }}>
                {featureLinks.map(({ name, url, count }) => (
                  <li key={url}>
                    <MuiLink component={Link} href={url} underline="hover" sx={{ fontWeight: 600 }}>
                      {name}
                    </MuiLink>{" "}
                    <Typography component="span" variant="body2" sx={{ color: "text.secondary" }}>
                      ({count} cards)
                    </Typography>
                  </li>
                ))}
              </Box>
            </Box>
          )}

          {isLoading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              {category && categoryCards.length > 0 && (
                <>
                  <Typography variant="h5" gutterBottom sx={{ mt: 4, mb: 3 }}>
                    {category === NEW_CATEGORY ? "Added to ccreward in the last 3 months" : `Top Cards for ${category}`}
                  </Typography>

                  <Box sx={{ width: "100%" }}>
                    <TopCardsGrid
                      cards={categoryCards}
                      isMobile={isMobile}
                      isTablet={isTablet}
                      handleCardClick={handleCardClick}
                      theme={theme}
                    />
                  </Box>
                </>
              )}

              {category && categoryCards.length === 0 && (
                <Alert severity="info" sx={{ mt: 2 }}>
                  No cards found for this category.
                </Alert>
              )}
            </>
          )}

          <CardComparisonTable comparison={pageComparison} />
        </Container>

        <SignInDialog
          open={openDialog}
          onClose={handleCloseDialog}
          onGoogleSignIn={() => handleSignInWith(signInWithGoogle, 'google')}
          onAppleSignIn={() => handleSignInWith(signInWithApple, 'apple')}
          title="Sign In Required"
          message="Please sign in to calculate your rewards."
          onCancel={handleCloseDialog}
        />

        {alert.open && (
          <Alert
            severity={alert.severity}
            onClose={() => setAlert({ ...alert, open: false })}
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

        <Footer />
      </Box>
    </m.div>
  );
};

export default TopCardsPage;

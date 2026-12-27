"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Box,
  Container,
  Typography,
  Grid,
  Paper,
  Chip,
  Divider,
  CircularProgress,
  Alert,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  LinearProgress,
  Tooltip,
  IconButton,
  Fade,
  Collapse,
  useTheme,
  alpha,
} from "@mui/material";

// Icons
import FlightTakeoffIcon from "@mui/icons-material/FlightTakeoff";
import TrainIcon from "@mui/icons-material/Train";
import GolfCourseIcon from "@mui/icons-material/GolfCourse";
import LocalTaxiIcon from "@mui/icons-material/LocalTaxi";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import BlockIcon from "@mui/icons-material/Block";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import PublicIcon from "@mui/icons-material/Public";
import HomeIcon from "@mui/icons-material/Home";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import WorkOutlinedIcon from "@mui/icons-material/WorkOutlined";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import StarIcon from "@mui/icons-material/Star";

import { useAuth } from "@/core/providers/AuthContext";
import useCardImagesData from "@/core/hooks/useCardImagesData";
import { fetchCardDetails, fetchCardGoals } from "@/core/services/api";
import { bankDisplayName } from "@/core/utils/bankNames";
import TiltCard from "@/shared/components/ui/TiltCard";
import { formatRegionMoney } from "@/core/config/regions";
import Footer from "@/shared/components/layout/Footer";
import Header from "@/shared/components/layout/Header";
import SignInDialog from "@/shared/components/auth/SignInDialog";
import { cardVerdict } from "../cardFacts";
import FeeBreakEven, { hasBreakEven } from "./FeeBreakEven";

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

const formatCurrency = (amount, country) => {
  if (amount === "NA" || amount === undefined || amount === null) return "N/A";
  if (amount === 0) return "FREE";
  return formatRegionMoney(amount, country);
};

const isAccessAvailable = (access) => {
  return (
    access &&
    access !== "NA" &&
    access !== 0 &&
    access !== "0" &&
    access !== "Not Available"
  );
};

const renderAccessValue = (access) => {
  if (!access || access === "NA") return { value: "N/A", isAvailable: false };

  const UNLIMITED = "Unlimited";

  if (access === 999 || access === "999") {
    return { value: UNLIMITED, isAvailable: true };
  }

  if (typeof access === "string") {
    return { value: access, isAvailable: true };
  }

  const periods = [
    { key: "daily", label: "/day" },
    { key: "weekly", label: "/week" },
    { key: "monthly", label: "/month" },
    { key: "quarterly", label: "/quarter" },
    { key: "halfYearly", label: "/6 months" },
    { key: "annual", label: "/year" },
    { key: "transaction", label: "/transaction" },
  ];

  const found = periods.find(
    (p) => access[p.key] !== undefined && access[p.key] !== "NA"
  );
  if (found) {
    let val = access[found.key];
    if (val === 999 || val === "999") val = UNLIMITED;
    return { value: `${val}${found.label}`, isAvailable: true };
  }

  return { value: "Check details", isAvailable: true };
};

// ============================================================================
// REUSABLE COMPONENTS
// ============================================================================

// Section Header Component
const SectionHeader = ({ icon: Icon, title, subtitle, color = "primary" }) => {
  const theme = useTheme();
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 3 }}>
      <Box
        sx={{
          width: 48,
          height: 48,
          borderRadius: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: `rgba(${theme.vars.palette[color].mainChannel} / 0.1)`,
          color: `${color}.main`,
        }}
      >
        <Icon sx={{ fontSize: 26 }} />
      </Box>
      <Box>
        <Typography
          variant="h6"
          sx={{ fontWeight: 700, lineHeight: 1.2, color: "text.primary" }}
        >
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" sx={{
            color: "text.secondary"
          }}>
            {subtitle}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

// Stat Card Component
const StatCard = ({
  label,
  value,
  icon: Icon,
  color = "primary",
  tooltip,
  variant = "filled",
}) => {
  const theme = useTheme();
  const isFilled = variant === "filled";

  const content = (
    <Box
      sx={{
        p: 2.5,
        borderRadius: 3,
        bgcolor: isFilled
          ? `rgba(${theme.vars.palette[color].mainChannel} / 0.08)`
          : "background.paper",
        border: isFilled ? "none" : "1px solid",
        borderColor: "divider",
        textAlign: "center",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        transition: "transform 0.2s ease, box-shadow 0.2s ease",
        "&:hover": {
          transform: "translateY(-2px)",
          boxShadow: `0 8px 24px rgba(${theme.vars.palette[color].mainChannel} / 0.15)`,
        },
      }}
    >
      {Icon && (
        <Icon
          sx={{
            fontSize: 28,
            color: `${color}.main`,
            mb: 1,
            mx: "auto",
            opacity: 0.8,
          }}
        />
      )}
      <Typography
        variant="caption"
        sx={{
          textTransform: "uppercase",
          fontWeight: 600,
          letterSpacing: "0.5px",
          color: "text.secondary",
          mb: 0.5,
        }}
      >
        {label}
      </Typography>
      <Typography
        variant="h5"
        sx={{
          fontWeight: 700,
          color: `${color}.main`,
        }}
      >
        {value}
      </Typography>
    </Box>
  );

  if (tooltip) {
    return (
      <Tooltip title={tooltip} arrow placement="top">
        {content}
      </Tooltip>
    );
  }

  return content;
};

// Access Badge Component
const AccessBadge = ({ value, isAvailable, size = "medium" }) => {
  const theme = useTheme();

  if (!isAvailable) {
    return (
      <Chip
        icon={<CancelIcon />}
        label="Not Available"
        size={size}
        sx={{
          // grey shades have no *Channel CSS var; grey.500 (#9E9E9E) is
          // scheme-independent, so a literal is exact
          bgcolor: `rgba(158, 158, 158, 0.1)`,
          color: "text.secondary",
          fontWeight: 500,
          "& .MuiChip-icon": {
            color: "text.disabled",
          },
        }}
      />
    );
  }

  const isUnlimited = value === "Unlimited";

  return (
    <Chip
      icon={isUnlimited ? <StarIcon /> : <CheckCircleIcon />}
      label={value}
      size={size}
      sx={{
        bgcolor: isUnlimited
          ? `rgba(${theme.vars.palette.warning.mainChannel} / 0.15)`
          : `rgba(${theme.vars.palette.success.mainChannel} / 0.1)`,
        color: isUnlimited ? "warning.dark" : "success.dark",
        fontWeight: 600,
        fontSize: size === "large" ? "1rem" : "0.875rem",
        py: size === "large" ? 2.5 : 1,
        "& .MuiChip-icon": {
          color: isUnlimited ? "warning.main" : "success.main",
        },
      }}
    />
  );
};

// Perk Item Component
const PerkItem = ({ icon: Icon, label, access, color = "primary" }) => {
  const theme = useTheme();
  const { value, isAvailable } = renderAccessValue(access);

  if (!isAccessAvailable(access)) return null;

  return (
    <Box
      sx={{
        p: 2.5,
        borderRadius: 3,
        bgcolor: "background.paper",
        border: "1px solid",
        borderColor: "divider",
        display: "flex",
        alignItems: "center",
        gap: 2,
        transition: "border-color 0.2s ease, background-color 0.2s ease",
        "&:hover": {
          borderColor: `${color}.main`,
          bgcolor: `rgba(${theme.vars.palette[color].mainChannel} / 0.02)`,
        },
      }}
    >
      <Box
        sx={{
          width: 44,
          height: 44,
          borderRadius: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          bgcolor: `rgba(${theme.vars.palette[color].mainChannel} / 0.1)`,
          color: `${color}.main`,
          flexShrink: 0,
        }}
      >
        <Icon sx={{ fontSize: 24 }} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography
          variant="body2"
          sx={{
            color: "text.secondary",
            fontWeight: 500
          }}>
          {label}
        </Typography>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
          {value}
        </Typography>
      </Box>
    </Box>
  );
};

// Milestone Card Component
const MilestoneCard = ({ goal, index, country }) => {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);

  const progressColors = [
    "primary",
    "secondary",
    "success",
    "warning",
    "info",
  ];
  const color = progressColors[index % progressColors.length];

  return (
    <Paper
      elevation={0}
      sx={{
        p: 3,
        borderRadius: 3,
        border: "1px solid",
        borderColor: "divider",
        bgcolor: "background.paper",
        transition: "border-color 0.3s ease, box-shadow 0.3s ease",
        "&:hover": {
          borderColor: `${color}.main`,
          boxShadow: `0 4px 20px rgba(${theme.vars.palette[color].mainChannel} / 0.12)`,
        },
      }}
    >
      {/* Milestone Header */}
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2, mb: 2 }}>
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            bgcolor: `rgba(${theme.vars.palette[color].mainChannel} / 0.1)`,
            color: `${color}.main`,
            fontWeight: 700,
            fontSize: "1rem",
            flexShrink: 0,
          }}
        >
          {index + 1}
        </Box>
        <Box sx={{ flex: 1 }}>
          <Typography
            variant="subtitle1"
            sx={{ fontWeight: 700, lineHeight: 1.3 }}
          >
            {goal.name || `Milestone ${index + 1}`}
          </Typography>
          {goal.spendsNeeded && (
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                mt: 0.5
              }}>
              Spend{" "}
              <Box component="span" sx={{ fontWeight: 600, color: `${color}.main` }}>
                {formatCurrency(goal.spendsNeeded, country)}
              </Box>{" "}
              {goal.period && `in ${goal.period}`}
            </Typography>
          )}
        </Box>
      </Box>
      {/* Reward Info */}
      {goal.reward && (
        <Box
          sx={{
            p: 2,
            borderRadius: 2,
            bgcolor: `rgba(${theme.vars.palette[color].mainChannel} / 0.06)`,
            mb: 2,
          }}
        >
          <Typography
            variant="caption"
            sx={{
              textTransform: "uppercase",
              fontWeight: 600,
              letterSpacing: "0.5px",
              color: "text.secondary",
            }}
          >
            Reward
          </Typography>
          <Typography
            variant="h6"
            sx={{ fontWeight: 700, color: `${color}.main` }}
          >
            {goal.reward}
          </Typography>
        </Box>
      )}
      {/* Excluded Categories (if any) */}
      {goal.excludedCategories && goal.excludedCategories.length > 0 && (
        <>
          <Button
            size="small"
            onClick={() => setExpanded(!expanded)}
            endIcon={expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            sx={{
              color: "text.secondary",
              textTransform: "none",
              p: 0,
              minWidth: 0,
              "&:hover": { bgcolor: "transparent", color: "text.primary" },
            }}
          >
            {expanded ? "Hide" : "Show"} excluded categories
          </Button>
          <Collapse in={expanded}>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 1.5 }}>
              {goal.excludedCategories.map((cat, i) => (
                <Chip
                  key={i}
                  label={cat}
                  size="small"
                  variant="outlined"
                  sx={{
                    fontSize: "0.75rem",
                    height: 24,
                    borderColor: "divider",
                    color: "text.secondary",
                  }}
                />
              ))}
            </Box>
          </Collapse>
        </>
      )}
    </Paper>
  );
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

// facts: what the signed-out page shows (buildCardFacts). Signing in must not hide any of them,
// so they fill in whatever the card details leave out.
const CardPage = ({ bankName, cardName, country, facts = [] }) => {
  const { user, loading: authLoading, signInWithGoogle, signInWithApple } = useAuth();
  const router = useRouter();
  const theme = useTheme();
  
  const [data, setData] = useState(null);
  const [goals, setGoals] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [openDialog, setOpenDialog] = useState(false);

  // Fetch card images
  const { cardImagesData } = useCardImagesData();

  // Card image handling - Using hook logic
  const cardDetails = useMemo(() => {
    return cardImagesData?.find(
      (item) =>
        item.bank.toLowerCase() === bankName.toLowerCase() &&
        item.cardName.toLowerCase() === cardName.toLowerCase()
    );
  }, [cardImagesData, bankName, cardName]);

  const cardImage = cardDetails?.id;
  const orientation = cardDetails?.orientation || "horizontal";

  const ambientColor = useMemo(() => {
    return data?.ambientColor || theme.palette.primary.main;
  }, [data, theme]);

  // Data fetching
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      setLoading(false);
      setOpenDialog(true);
      return;
    }

    const fetchData = async () => {
      try {
        const detailsData = await fetchCardDetails(bankName, cardName, country);

        if (!detailsData) {
          // If null returned, it might be 404 or error. 
          // fetchCardDetails returns null on error in some cases or throws. 
          // Our implementation in api.js throws on 404/500 usually via handleApiError 
          // but returns null if region not init.
          // However, fetchWithCache might handle some errors.
          // Let's assume if it returns data it's good.
          // If api.js throws, it will go to catch.
          // If it returns null/undefined without throwing (e.g. region not init), we might want to handle it.
          // But here since we have a region (country is passed), it should work.
           
           // If we modify api.js to throw on 404, we catch it here.
           // api.js uses handleApiError which throws.
        }
        
        // fetchCardDetails returns the data directly.
        setData(detailsData);

        // Fetch Goals
        const goalsData = await fetchCardGoals(bankName, cardName, country);
        if (goalsData) {
           setGoals(goalsData);
        }

      } catch (err) {
        console.error(err);
        // Check for 404 equivalent. api.js throws error with response.
        if (err.response && err.response.status === 404) {
             router.replace("/404");
             return;
        }
        setError(err.message || "Failed to fetch card details");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, authLoading, bankName, cardName, country, router]);

  const handleSignIn = async (signIn) => {
    try {
      await signIn();
      setOpenDialog(false);
    } catch (error) {
      console.error("Sign in failed", error);
    }
  };

  const factValue = (label) => facts.find((fact) => fact.label === label)?.value;
  const accessOrFact = (access, label) => (isAccessAvailable(access) ? access : factValue(label));
  const feeOrFact = (amount, label) => {
    const fee = formatCurrency(amount, country);
    return fee === "N/A" ? factValue(label) ?? fee : fee;
  };
  // "None" is what the lounge badges already say as "Not Available"
  const loungeAccess = (access, label) => {
    const value = accessOrFact(access, label);
    return renderAccessValue(value === "None" ? null : value);
  };

  const domesticLounge = loungeAccess(data?.airportLoungeAccess?.domestic, "Domestic airport lounges");
  const internationalLounge = loungeAccess(data?.airportLoungeAccess?.international, "International airport lounges");
  const railwayAccess = accessOrFact(data?.railwayLoungeAccess, "Railway lounges");
  const golfAccess = accessOrFact(data?.golfAccess, "Golf");
  // "None" isn't a perk, but the public page says so: it goes in a line of its own
  const railwayLounge = railwayAccess === "None" ? null : railwayAccess;
  const golf = golfAccess === "None" ? null : golfAccess;
  const notIncluded = [railwayAccess === "None" && "railway lounges", golfAccess === "None" && "golf"].filter(Boolean);
  const hasOtherPerks =
    isAccessAvailable(railwayLounge) || isAccessAvailable(golf) || isAccessAvailable(data?.limoAccess);

  const verdict = cardVerdict(data?.verdict);
  const markup = factValue("Foreign currency markup");
  const segment = factValue("Segment");
  const hasIncome = Boolean(data?.incomeRequirement && data.incomeRequirement !== "NA");
  const minIncome = hasIncome ? formatCurrency(data.incomeRequirement, country) : factValue("Minimum income");
  // Four fee tiles go two by two; three share a row
  const feeTileSize = markup && minIncome ? 6 : { xs: 6, sm: 4 };
  const extraTileSize = markup && minIncome ? 6 : { xs: 12, sm: 4 };

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Header />
      <Container component="main" id="main" maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
        {/* Loading State */}
        {loading && (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              py: 12,
              gap: 2,
            }}
          >
            <CircularProgress size={48} thickness={4} />
            <Typography sx={{
              color: "text.secondary"
            }}>
              Loading card details...
            </Typography>
          </Box>
        )}

        {/* Error State */}
        {error && (
          <Alert
            severity="error"
            sx={{ borderRadius: 3 }}
            action={
              <Button color="inherit" size="small" onClick={() => router.back()}>
                Go Back
              </Button>
            }
          >
            {error}
          </Alert>
        )}

        {/* Sign In Required */}
        {!loading && !user && (
          <Paper
            elevation={0}
            sx={{
              p: 4,
              textAlign: "center",
              borderRadius: 4,
              border: "1px solid",
              borderColor: "divider",
            }}
          >
            <CreditCardIcon
              sx={{ fontSize: 64, color: "text.disabled", mb: 2 }}
            />
            <Typography variant="h5" gutterBottom sx={{ fontWeight: 700 }}>
              Sign In Required
            </Typography>
            <Typography
              sx={{
                color: "text.secondary",
                mb: 3,
                maxWidth: 400,
                mx: "auto"
              }}>
              Please sign in to view detailed card benefits and features.
            </Typography>
            <Button
              variant="contained"
              size="large"
              onClick={() => setOpenDialog(true)}
              sx={{ borderRadius: 2, px: 4 }}
            >
              Sign In to Continue
            </Button>
          </Paper>
        )}

        {/* Main Content */}
        {data && (
          <Fade in={!loading} timeout={400}>
            <Box>
              {/* ============================================================ */}
              {/* HERO SECTION */}
              {/* ============================================================ */}
              <Paper
                elevation={0}
                sx={{
                  p: { xs: 3, md: 5 },
                  mb: 4,
                  borderRadius: 4,
                  background: `linear-gradient(135deg, ${alpha(ambientColor, 0.08)} 0%, rgba(${theme.vars.palette.background.paperChannel} / 0.95) 100%)`,
                  border: "1px solid",
                  borderColor: "divider",
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                {/* Background Glow */}
                <Box
                  sx={{
                    position: "absolute",
                    top: -100,
                    right: -100,
                    width: 300,
                    height: 300,
                    background: `radial-gradient(circle, ${alpha(ambientColor, 0.15)} 0%, transparent 70%)`,
                    filter: "blur(60px)",
                    pointerEvents: "none",
                  }}
                />

                <Grid container spacing={4} sx={{
                  alignItems: "center"
                }}>
                  {/* Card Image */}
                  <Grid size={{ xs: 12, md: 5 }}>
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "center",
                        position: "relative",
                      }}
                    >
                      {cardImage ? (
                        <TiltCard
                          src={cardImage}
                          alt={`${bankName} ${cardName}`}
                          height={orientation === "vertical" ? 320 : 220}
                          orientation={orientation}
                          fetchPriority="high"
                        />
                      ) : (
                        <Box
                          sx={{
                            height: 220,
                            width: "100%",
                            maxWidth: 349,
                            bgcolor: `rgba(${theme.vars.palette.dividerChannel} / 0.3)`,
                            borderRadius: 4,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <CreditCardIcon
                            sx={{ fontSize: 64, color: "text.disabled" }}
                          />
                        </Box>
                      )}
                    </Box>
                  </Grid>

                  {/* Card Info */}
                  <Grid size={{ xs: 12, md: 7 }}>
                    <Box>
                      <Chip
                        label={bankDisplayName(bankName)}
                        size="small"
                        sx={{
                          mb: 2,
                          fontWeight: 600,
                          bgcolor: alpha(ambientColor, 0.1),
                          color: ambientColor,
                        }}
                      />
                      <Typography
                        variant="h3"
                        component="h1"
                        sx={{
                          fontWeight: 800,
                          mb: verdict || segment ? 1.5 : 3,
                          fontSize: { xs: "1.75rem", sm: "2.25rem", md: "2.5rem" },
                          lineHeight: 1.2,
                        }}
                      >
                        {cardName}
                      </Typography>

                      {(verdict || segment) && (
                        <Box sx={{ mb: 3 }}>
                          {verdict && (
                            <Typography>
                              <Box component="span" sx={{ color: "text.secondary" }}>ccreward&apos;s verdict: </Box>
                              <Box component="span" sx={{ fontWeight: 700 }}>{verdict}</Box>
                            </Typography>
                          )}
                          {segment && (
                            <Typography variant="body2" sx={{ color: "text.secondary", mt: verdict ? 0.5 : 0 }}>
                              Segment: {segment}
                            </Typography>
                          )}
                        </Box>
                      )}

                      {/* Fee Cards */}
                      <Grid container spacing={2}>
                        <Grid size={feeTileSize}>
                          <StatCard
                            label="Joining Fee"
                            value={feeOrFact(data.joiningFees, "Joining fee")}
                            color="primary"
                          />
                        </Grid>
                        <Grid size={feeTileSize}>
                          <StatCard
                            label="Annual Fee"
                            value={feeOrFact(data.annualFees, "Annual fee")}
                            color="secondary"
                          />
                        </Grid>
                        {/* Left out when it isn't known, never shown as zero */}
                        {markup && (
                          <Grid size={extraTileSize}>
                            <StatCard label="Foreign currency markup" value={markup} color="info" />
                          </Grid>
                        )}
                        {minIncome && (
                          <Grid size={extraTileSize}>
                            <StatCard
                              label="Min. Income"
                              value={minIncome}
                              icon={WorkOutlinedIcon}
                              color="info"
                              variant="outlined"
                            />
                          </Grid>
                        )}
                      </Grid>
                    </Box>
                  </Grid>
                </Grid>
              </Paper>

              {/* ============================================================ */}
              {/* LOUNGE ACCESS SECTION */}
              {/* ============================================================ */}
              <Paper
                elevation={0}
                sx={{
                  p: { xs: 3, md: 4 },
                  mb: 4,
                  borderRadius: 4,
                  border: "1px solid",
                  borderColor: "divider",
                }}
              >
                <SectionHeader
                  icon={FlightTakeoffIcon}
                  title="Airport Lounge Access"
                  subtitle="Complimentary lounge visits included with this card"
                  color="primary"
                />

                <Grid container spacing={3}>
                  {/* Domestic */}
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Box
                      sx={{
                        p: 3,
                        borderRadius: 3,
                        bgcolor: `rgba(${theme.vars.palette.primary.mainChannel} / 0.04)`,
                        border: "1px solid",
                        borderColor: `rgba(${theme.vars.palette.primary.mainChannel} / 0.1)`,
                        textAlign: "center",
                        height: "100%",
                      }}
                    >
                      <Box
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 1,
                          mb: 2,
                          color: "text.secondary",
                        }}
                      >
                        <HomeIcon sx={{ fontSize: 20 }} />
                        <Typography
                          variant="subtitle2"
                          sx={{ fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}
                        >
                          Domestic
                        </Typography>
                      </Box>
                      <Box sx={{ mt: 1 }}>
                        <AccessBadge
                          value={domesticLounge.value}
                          isAvailable={domesticLounge.isAvailable}
                          size="large"
                        />
                      </Box>
                    </Box>
                  </Grid>

                  {/* International */}
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Box
                      sx={{
                        p: 3,
                        borderRadius: 3,
                        bgcolor: `rgba(${theme.vars.palette.secondary.mainChannel} / 0.04)`,
                        border: "1px solid",
                        borderColor: `rgba(${theme.vars.palette.secondary.mainChannel} / 0.1)`,
                        textAlign: "center",
                        height: "100%",
                      }}
                    >
                      <Box
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 1,
                          mb: 2,
                          color: "text.secondary",
                        }}
                      >
                        <PublicIcon sx={{ fontSize: 20 }} />
                        <Typography
                          variant="subtitle2"
                          sx={{ fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}
                        >
                          International
                        </Typography>
                      </Box>
                      <Box sx={{ mt: 1 }}>
                        <AccessBadge
                          value={internationalLounge.value}
                          isAvailable={internationalLounge.isAvailable}
                          size="large"
                        />
                      </Box>
                    </Box>
                  </Grid>
                </Grid>
                {notIncluded.length > 0 && (
                  <Typography variant="body2" sx={{ color: "text.secondary", mt: 2 }}>
                    Not included: {notIncluded.join(", ")}
                  </Typography>
                )}
              </Paper>

              {/* ============================================================ */}
              {/* OTHER TRAVEL PERKS */}
              {/* ============================================================ */}
              {hasOtherPerks && (
                <Paper
                  elevation={0}
                  sx={{
                    p: { xs: 3, md: 4 },
                    mb: 4,
                    borderRadius: 4,
                    border: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <SectionHeader
                    icon={TrendingUpIcon}
                    title="Additional Perks"
                    subtitle="Extra benefits included with your card"
                    color="success"
                  />

                  <Grid container spacing={2}>
                    {isAccessAvailable(railwayLounge) && (
                      <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                        <PerkItem
                          icon={TrainIcon}
                          label="Railway Lounge"
                          access={railwayLounge}
                          color="info"
                        />
                      </Grid>
                    )}
                    {isAccessAvailable(golf) && (
                      <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                        <PerkItem
                          icon={GolfCourseIcon}
                          label="Golf Access"
                          access={golf}
                          color="success"
                        />
                      </Grid>
                    )}
                    {isAccessAvailable(data.limoAccess) && (
                      <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                        <PerkItem
                          icon={LocalTaxiIcon}
                          label="Limo/Chauffeur Service"
                          access={data.limoAccess}
                          color="warning"
                        />
                      </Grid>
                    )}
                  </Grid>
                </Paper>
              )}

              {/* ============================================================ */}
              {/* ANNUAL FEE BREAK-EVEN */}
              {/* ============================================================ */}
              {hasBreakEven(data.annualFees) && (
                <Paper
                  elevation={0}
                  sx={{
                    p: { xs: 3, md: 4 },
                    mb: 4,
                    borderRadius: 4,
                    border: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <SectionHeader
                    icon={TrendingUpIcon}
                    title="Is the annual fee worth it?"
                    subtitle="See how much you need to spend to earn it back"
                    color="success"
                  />
                  <FeeBreakEven annualFees={data.annualFees} goals={goals} country={country} />
                </Paper>
              )}

              {/* ============================================================ */}
              {/* MILESTONES / GOALS */}
              {/* ============================================================ */}
              {goals && goals.length > 0 && (
                <Paper
                  elevation={0}
                  sx={{
                    p: { xs: 3, md: 4 },
                    mb: 4,
                    borderRadius: 4,
                    border: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <SectionHeader
                    icon={EmojiEventsIcon}
                    title="Milestone Rewards"
                    subtitle={`${goals.length} milestone${goals.length > 1 ? "s" : ""} to unlock rewards`}
                    color="warning"
                  />

                  <Grid container spacing={3}>
                    {goals.map((goal, index) => (
                      <Grid size={{ xs: 12, md: 6 }} key={index}>
                        <MilestoneCard
                          goal={goal}
                          index={index}
                          country={country}
                        />
                      </Grid>
                    ))}
                  </Grid>
                </Paper>
              )}

              {/* ============================================================ */}
              {/* EXCLUDED CATEGORIES */}
              {/* ============================================================ */}
              {data.excludedCategories && data.excludedCategories.length > 0 && (
                <Paper
                  elevation={0}
                  sx={{
                    p: { xs: 3, md: 4 },
                    borderRadius: 4,
                    border: "1px solid",
                    borderColor: "divider",
                    bgcolor: `rgba(${theme.vars.palette.error.mainChannel} / 0.02)`,
                  }}
                >
                  <SectionHeader
                    icon={BlockIcon}
                    title="Excluded Categories"
                    subtitle="These categories may not earn rewards or have reduced benefits"
                    color="error"
                  />

                  <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                    {data.excludedCategories.map((category, index) => (
                      <Chip
                        key={index}
                        label={category}
                        size="small"
                        sx={{
                          bgcolor: `rgba(${theme.vars.palette.error.mainChannel} / 0.08)`,
                          color: "error.dark",
                          fontWeight: 500,
                          borderRadius: 2,
                          "&:hover": {
                            bgcolor: `rgba(${theme.vars.palette.error.mainChannel} / 0.12)`,
                          },
                        }}
                      />
                    ))}
                  </Box>
                </Paper>
              )}
            </Box>
          </Fade>
        )}
      </Container>
      {/* Sign In Dialog */}
      <SignInDialog
        open={openDialog}
        onClose={() => {
          if (user) setOpenDialog(false);
        }}
        onGoogleSignIn={() => handleSignIn(signInWithGoogle)}
        onAppleSignIn={() => handleSignIn(signInWithApple)}
        title="Sign In Required"
        message="Sign in to view detailed card benefits, fees, and exclusive features."
        icon={<CreditCardIcon sx={{ fontSize: 64, color: 'primary.main', opacity: 0.8 }} />}
        cancelLabel="Go Back Home"
        onCancel={() => router.push("/")}
      />
      <Footer />
    </Box>
  );
};

export default CardPage;

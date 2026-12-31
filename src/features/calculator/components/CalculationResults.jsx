"use client";

import { Fragment } from "react";
import { Paper, Typography, Box, CircularProgress, alpha } from "@mui/material";
import { m, AnimatePresence } from "framer-motion";
import CurrencyConversionInfo from "@/shared/components/ui/CurrencyConversionInfo";
import { isAboveCap, rewardDetails } from "@/core/utils/calculationDetails";

/**
 * spend: what the result is for, "For ₹5,000 at 5812 · Restaurants with HDFC Infinia Metal"
 * amount, currency: as entered
 */
const CalculationResults = ({ result, spend, amount, currency, isLoading, isOutdated = false }) => {
  const hasRewards =
    result && (result.points > 0 || result.cashback > 0 || result.miles > 0);
  // An amount in another currency is converted, and the rewards are in the card's own
  const details = hasRewards
    ? rewardDetails(result, result.currencyConversion?.nativeCurrency ?? currency)
    : [];
  const aboveCap = hasRewards && isAboveCap(result, result.currencyConversion?.nativeAmount ?? amount);

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        type: "spring",
        stiffness: 300,
        damping: 25,
        delay: 0.1,
      },
    },
    exit: {
      opacity: 0,
      y: -20,
      transition: {
        duration: 0.2,
      },
    },
  };

  // Celebration animations when rewards are high
  const celebrationVariants = {
    hidden: { scale: 0, rotate: -10, opacity: 0 },
    visible: {
      scale: 1,
      rotate: 0,
      opacity: 1,
      transition: {
        type: "spring",
        stiffness: 400,
        damping: 10,
        delay: 0.3,
      },
    },
  };

  // Loading spinner animation
  const spinnerVariants = {
    hidden: { opacity: 0, scale: 0.8 },
    visible: {
      opacity: 1,
      scale: 1,
      transition: {
        repeat: Infinity,
        repeatType: "mirror",
        duration: 0.8,
      },
    },
  };

  // Reward text number animation
  const numberVariants = {
    initial: { opacity: 0, y: 10 },
    animate: {
      opacity: 1,
      y: 0,
      transition: {
        type: "spring",
        stiffness: 300,
        damping: 15,
        delay: 0.4,
      },
    },
  };

  return (
    <AnimatePresence mode="wait">
      <m.div
        initial="hidden"
        animate="visible"
        exit="exit"
        variants={containerVariants}
      >
        <Paper
          elevation={3}
          sx={[
            {
              p: 2,
              mt: 2,
              width: "100%",
              borderRadius: 2,
              overflow: "hidden",
              position: "relative",
            },
            (theme) => {
              if (isOutdated) return { bgcolor: "action.hover", border: `1px solid ${theme.palette.divider}` };
              const tone = hasRewards ? theme.palette.success.main : theme.palette.error.main;
              return {
                bgcolor: alpha(tone, 0.12),
                border: `1px solid ${tone}`,
              };
            },
          ]}
        >
          {isLoading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
              <m.div
                variants={spinnerVariants}
                initial="hidden"
                animate="visible"
              >
                <CircularProgress />
              </m.div>
            </Box>
          ) : (
            <>
              <Typography variant="body2" align="center" sx={{ color: "text.secondary", mb: 1.5 }}>
                {spend}
              </Typography>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  position: "relative",
                }}
              >
                {hasRewards && !isOutdated && (
                  <>
                    <m.div
                      style={{
                        position: "absolute",
                        left: 10,
                        top: -5,
                      }}
                      variants={celebrationVariants}
                    >
                      <Typography variant="h4">🎉</Typography>
                    </m.div>
                    <m.div
                      style={{
                        position: "absolute",
                        right: 10,
                        top: -5,
                      }}
                      variants={celebrationVariants}
                    >
                      <Typography variant="h4">🎉</Typography>
                    </m.div>
                  </>
                )}

                <Typography
                  component="div"
                  variant="h6"
                  align="center"
                  sx={{
                    color: isOutdated ? "text.secondary" : "text.primary",
                    fontWeight: "bold",
                    fontSize: { xs: "1rem", sm: "1.25rem" },
                    // Room for the emoji on both sides
                    px: 7,
                  }}
                >
                  {hasRewards ? (
                    <m.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.4, delay: 0.2 }}
                    >
                      {/* Split the text to animate numbers separately */}
                      {renderAnimatedRewardText(result.rewardText)}
                    </m.div>
                  ) : (
                    <m.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.4, delay: 0.2 }}
                    >
                      😢 No rewards earned 😢
                    </m.span>
                  )}
                </Typography>
              </Box>

              {details.length > 0 && (
                <Box
                  component="dl"
                  sx={{
                    display: "grid",
                    gridTemplateColumns: "auto auto",
                    justifyContent: "center",
                    columnGap: 3,
                    rowGap: 0.5,
                    mt: 1.5,
                    mb: 0,
                    typography: "body2",
                  }}
                >
                  {details.map(({ label, value }) => (
                    <Fragment key={`${label} ${value}`}>
                      <Box component="dt" sx={{ color: "text.secondary" }}>{label}</Box>
                      <Box component="dd" sx={{ m: 0, color: isOutdated ? "text.secondary" : "text.primary" }}>{value}</Box>
                    </Fragment>
                  ))}
                </Box>
              )}

              {aboveCap && (
                <Typography variant="body2" align="center" sx={{ color: "text.secondary", mt: 1 }}>
                  This is above the card&apos;s cap, so you may earn less than shown.
                </Typography>
              )}

              {result?.currencyConversion && (
                <Box sx={{ mt: 1 }}>
                  <CurrencyConversionInfo
                    currencyConversion={result.currencyConversion}
                  />
                </Box>
              )}
            </>
          )}
        </Paper>
      </m.div>
    </AnimatePresence>
  );
};

// Helper to split and animate numbers in the reward text
const renderAnimatedRewardText = (text) => {
  // Regex to find numbers in the text
  const parts = text.split(/(\d+(?:\.\d+)?)/);

  return (
    <>
      {parts.map((part, index) => {
        // Check if this part is a number
        if (/^\d+(?:\.\d+)?$/.test(part)) {
          return (
            <m.span
              key={index}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{
                opacity: 1,
                scale: 1,
                transition: {
                  type: "spring",
                  stiffness: 500,
                  damping: 15,
                  delay: 0.4 + index * 0.1,
                },
              }}
              style={{ display: "inline-block", fontWeight: "bold" }}
            >
              {part}
            </m.span>
          );
        }

        // Regular text
        return <span key={index}>{part}</span>;
      })}
    </>
  );
};

export default CalculationResults;

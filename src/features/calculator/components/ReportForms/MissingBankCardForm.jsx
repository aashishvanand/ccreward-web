"use client";

import { use, useEffect, useRef, useState } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogActions,
  TextField,
  Stepper,
  Step,
  StepLabel,
  Radio,
  RadioGroup,
  FormControlLabel,
  FormControl,
  FormLabel,
  Box,
  Typography,
  IconButton,
  useTheme,
  CircularProgress,
  Alert,
} from "@mui/material";
import { Close as CloseIcon, ReportProblem as ReportIcon, CheckCircle as CheckCircleIcon } from "@mui/icons-material";
import { submitFeedback } from "@/core/services/api";
import { useAuth } from "@/core/providers/AuthContext";
import { useRegion, REGIONS } from "@/core/providers/RegionContext";
import SignInButtons from "@/shared/components/auth/SignInButtons";
import { BlockedSignInContext } from "@/shared/components/auth/blockedSignIn";
import CardNetworkSelector from "@/features/cards/components/CardNetworkSelector";

// Our own words for a failed send, never the server's text. api.js has already written
// the message for these cases (see friendlyError).
const sendErrorMessage = (error) => {
  if (error?.isNetwork || error?.isTimeout || error?.status === 401 || error?.status === 429) {
    return error.message;
  }
  return "Couldn't send your request. Please try again.";
};

/**
 * Request a card that isn't listed (Figma: Cards / Request a card), or report a missing
 * merchant code. Needs sign-in, like the API. Opened from "Can't find your card?" it starts
 * on the card request (startOnCard), prefilled with what the user typed.
 */
const MissingBankCardForm = ({ open, onClose, onSubmitSuccess, startOnCard = false, initialBank = "", initialCard = "", initialNetwork = "" }) => {
  const theme = useTheme();
  const { user, loading, signInWithGoogle, signInWithApple } = useAuth();
  const { message: blockedMessage, severity, clear: clearBlocked, trackDialog } = use(BlockedSignInContext);
  const { region } = useRegion();
  const [activeStep, setActiveStep] = useState(0);
  const [reportType, setReportType] = useState("");
  const [bankName, setBankName] = useState("");
  const [cardName, setCardName] = useState("");
  const [network, setNetwork] = useState("");
  const [mcc, setMcc] = useState("");
  const [merchantName, setMerchantName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sendError, setSendError] = useState("");
  // The card request that was sent, for the confirmation screen
  const [sentRequest, setSentRequest] = useState(null);

  const countryName = region ? REGIONS[region.toUpperCase()] || region.toUpperCase() : null;
  // Bumped on every close, so a send that finishes after the form was closed (and maybe
  // reopened for another request) changes nothing
  const sessionRef = useRef(0);

  // While this dialog asks for sign-in, it shows why one was refused (see SignInDialog)
  const needsSignIn = !loading && !user;
  useEffect(() => (open && needsSignIn ? trackDialog() : undefined), [open, needsSignIn, trackDialog]);

  // Opened from "Can't find your card?": go straight to the card request, prefilled
  useEffect(() => {
    if (!open) return;
    // A request that finished after the form was closed must not show its confirmation now
    setSentRequest(null);
    if (startOnCard) {
      setReportType("bank_or_card");
      setBankName(initialBank);
      setCardName(initialCard);
      setNetwork(initialNetwork || "");
      setActiveStep(1);
    }
  }, [open, startOnCard, initialBank, initialCard, initialNetwork]);

  const handleNext = () => {
    setActiveStep((prevActiveStep) => prevActiveStep + 1);
  };

  const handleBack = () => {
    setActiveStep((prevActiveStep) => prevActiveStep - 1);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const session = sessionRef.current;
    setIsSubmitting(true);

    setSendError("");

    // Reports go through the API's /v4/feedback endpoint (Turnstile + App Check
    // protected, rate limited) instead of a Google Form.
    try {
      if (reportType === "bank_or_card") {
        await submitFeedback({
          type: "missing_card",
          bank: bankName.trim(),
          cardName: cardName.trim(),
          country: region ? region.toLowerCase() : undefined,
          network: network || undefined,
        });
        if (session !== sessionRef.current) return;
        setSentRequest({ bank: bankName.trim(), card: cardName.trim(), country: countryName });
      } else if (reportType === "mcc") {
        await submitFeedback({
          type: "merchant",
          merchantName: merchantName.trim(),
          mccCode: String(mcc).trim(),
          country: region ? region.toLowerCase() : undefined,
        });
        if (session !== sessionRef.current) return;
        onSubmitSuccess("Thanks, we've got your report.");
        handleClose();
      }
    } catch (error) {
      console.error("Error:", error);
      if (session === sessionRef.current) setSendError(sendErrorMessage(error));
    } finally {
      if (session === sessionRef.current) setIsSubmitting(false);
    }
  };

  const clearForm = () => {
    setActiveStep(0);
    setReportType("");
    setBankName("");
    setCardName("");
    setNetwork("");
    setMcc("");
    setMerchantName("");
    setSendError("");
    setSentRequest(null);
  };

  const handleClose = () => {
    sessionRef.current += 1;
    setIsSubmitting(false);
    clearForm();
    onClose();
  };

  const steps = ["Select Report Type", "Enter Details"];

  const getStepContent = (step) => {
    switch (step) {
      case 0:
        return (
          <FormControl component="fieldset" fullWidth>
            <FormLabel component="legend" sx={{ mb: 2, fontWeight: 500 }}>
              What would you like to report?
            </FormLabel>
            <RadioGroup
              aria-label="report-type"
              name="report-type"
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
            >
              <FormControlLabel
                value="bank_or_card"
                control={<Radio />}
                label="A card or bank that isn't listed"
                sx={{ 
                  mb: 1, 
                  border: `1px solid ${theme.palette.divider}`, 
                  borderRadius: 2, 
                  p: 1, 
                  mx: 0,
                  '&:hover': { bgcolor: theme.palette.action.hover }
                }}
              />
              <FormControlLabel
                value="mcc"
                control={<Radio />}
                label="A merchant code (MCC) that's missing"
                sx={{ 
                  mb: 1, 
                  border: `1px solid ${theme.palette.divider}`, 
                  borderRadius: 2, 
                  p: 1, 
                  mx: 0,
                  '&:hover': { bgcolor: theme.palette.action.hover }
                }}
              />
            </RadioGroup>
          </FormControl>
        );
      case 1:
        if (reportType === "bank_or_card") {
          return (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField
                fullWidth
                label="Bank Name"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                required
                variant="outlined"
                autoComplete="off"
              />
              <TextField
                fullWidth
                label="Card Name"
                value={cardName}
                onChange={(e) => setCardName(e.target.value)}
                required
                variant="outlined"
                autoComplete="off"
              />
              {countryName && (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  Country: {countryName}
                </Typography>
              )}
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1, color: "text.secondary", fontWeight: 600 }}>
                  Card network (optional)
                </Typography>
                <CardNetworkSelector selectedNetwork={network} onNetworkChange={setNetwork} />
              </Box>
            </Box>
          );
        } else if (reportType === "mcc") {
          return (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField
                fullWidth
                label="MCC"
                value={mcc}
                onChange={(e) => setMcc(e.target.value)}
                required
                type="number"
                autoComplete="off"
                slotProps={{
                  htmlInput: {
                    min: "0700",
                    max: "9999",
                    inputMode: "numeric",
                  },
                }}
                variant="outlined"
              />
              <TextField
                fullWidth
                label="Merchant Name"
                value={merchantName}
                onChange={(e) => setMerchantName(e.target.value)}
                required
                variant="outlined"
                autoComplete="off"
              />
            </Box>
          );
        }
        return null;
      default:
        return "Unknown step";
    }
  };

  return (
    <Dialog
      aria-labelledby="missing-bank-card-dialog-title"
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: 3,
            overflow: "hidden"
          }
        }
      }}
    >
      <form onSubmit={handleSubmit}>
        <Box sx={{ 
          background: `linear-gradient(135deg, ${theme.palette.secondary.main} 0%, ${theme.palette.secondary.dark} 100%)`,
          color: "white",
          p: 3,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between"
        }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <ReportIcon sx={{ fontSize: 32, opacity: 0.9 }} />
            <Typography id="missing-bank-card-dialog-title" variant="h5" sx={{
              fontWeight: "bold"
            }}>{reportType === "bank_or_card" ? "Request a card" : "Report missing info"}</Typography>
          </Box>
          <IconButton onClick={handleClose} aria-label="Close dialog" sx={{ color: "white", opacity: 0.8, '&:hover': { opacity: 1 } }}>
            <CloseIcon />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 3, mt: 2 }}>
          {sentRequest ? (
            <Box sx={{ textAlign: "center", py: 2 }}>
              <CheckCircleIcon color="success" sx={{ fontSize: 48, mb: 1 }} />
              <Typography variant="h6" sx={{ fontWeight: 600, mb: 1 }}>Request sent</Typography>
              <Typography sx={{ color: "text.secondary" }}>
                We&apos;ve got your request for {[sentRequest.bank, sentRequest.card].filter(Boolean).join(" ")}
                {sentRequest.country ? ` in ${sentRequest.country}` : ""}. Thanks for helping us add it.
              </Typography>
            </Box>
          ) : needsSignIn ? (
            <Box sx={{ textAlign: "center", py: 1 }}>
              <Typography sx={{ mb: 2 }}>
                Sign in to send a request. It lets us know who asked, and keeps your cards in
                sync with the ccreward app.
              </Typography>
              <SignInButtons
                onGoogleSignIn={() => signInWithGoogle().catch(() => {})}
                onAppleSignIn={() => signInWithApple().catch(() => {})}
              />
              {blockedMessage && (
                <Alert severity={severity} onClose={clearBlocked} sx={{ mt: 2, textAlign: "left" }}>
                  {blockedMessage}
                </Alert>
              )}
            </Box>
          ) : (
            <>
              <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
                {steps.map((label) => (
                  <Step key={label}>
                    <StepLabel>{label}</StepLabel>
                  </Step>
                ))}
              </Stepper>
              {getStepContent(activeStep)}
              {sendError && <Alert severity="error" sx={{ mt: 2 }}>{sendError}</Alert>}
            </>
          )}
        </DialogContent>

        {sentRequest ? (
          <DialogActions sx={{ p: 3, pt: 0 }}>
            <Button variant="contained" onClick={handleClose} sx={{ px: 4 }}>Done</Button>
          </DialogActions>
        ) : (
        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button 
            onClick={handleClose}
            sx={{ color: 'text.secondary', px: 3 }}
          >
            Cancel
          </Button>
          {activeStep > 0 && (
            <Button onClick={handleBack} sx={{ px: 3 }}>
              Back
            </Button>
          )}
          {activeStep < steps.length - 1 ? (
            <Button 
              onClick={handleNext} 
              disabled={!reportType || !user}
              variant="contained"
              sx={{
                px: 4,
                py: 1,
                borderRadius: 2,
                background: `linear-gradient(45deg, ${theme.palette.secondary.main} 30%, ${theme.palette.secondary.light} 90%)`,
                boxShadow: '0 3px 5px 2px rgba(156, 39, 176, .3)', // Adjusted shadow color for secondary theme
              }}
            >
              Next
            </Button>
          ) : (
            <Button
              type="submit"
              variant="contained"
              disabled={isSubmitting || !user}
              sx={{
                px: 4,
                py: 1,
                borderRadius: 2,
                background: `linear-gradient(45deg, ${theme.palette.secondary.main} 30%, ${theme.palette.secondary.light} 90%)`,
                boxShadow: '0 3px 5px 2px rgba(156, 39, 176, .3)',
              }}
            >
              {isSubmitting ? (
                <>
                  <CircularProgress size={16} color="inherit" sx={{ mr: 1 }} aria-hidden="true" />
                  Submitting…
                </>
              ) : "Submit"}
            </Button>
          )}
        </DialogActions>
        )}
      </form>
    </Dialog>
  );
};

export default MissingBankCardForm;

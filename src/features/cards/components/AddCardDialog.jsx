"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Button,
  MenuItem,
  CircularProgress,
  Typography,
  Box,
  Select,
  FormControl,
  InputLabel,
  useTheme,
  Snackbar,
  Alert,
  Paper,
  Autocomplete,
  IconButton,
  Stack,
} from "@mui/material";
import { Close as CloseIcon, AddCard as AddCardIcon } from "@mui/icons-material";
import CardNetworkSelector from "./CardNetworkSelector";
import { fetchBanks, fetchCards } from "@/core/services/api";
import { m, AnimatePresence } from "framer-motion";
import { useRegion } from "@/core/providers/RegionContext";
import MissingBankCardForm from "@/features/calculator/components/ReportForms/MissingBankCardForm";

export default function AddCardDialog({ open, onClose, onAddCard }) {
  const theme = useTheme();
  const { region, isInitialized } = useRegion();

  const [isLoading, setIsLoading] = useState(false);
  const [banks, setBanks] = useState([]);
  const [cards, setCards] = useState([]);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  const [newCard, setNewCard] = useState({
    bank: "",
    cardName: "",
    network: "",
  });
  // Which list failed to load ("banks" | "cards"), shown inline with a Retry
  const [loadError, setLoadError] = useState(null);
  // What the user typed, to prefill a card request when their card isn't listed
  const [bankInput, setBankInput] = useState("");
  const [cardInput, setCardInput] = useState("");
  const [requestOpen, setRequestOpen] = useState(false);

  useEffect(() => {
    if (open && isInitialized && region) {
      setNewCard({
        bank: "",
        cardName: "",
        network: "",
      });
      setCards([]);
      setBankInput("");
      setCardInput("");
      fetchBankList();
    }
  }, [open, isInitialized, region]);

  const fetchBankList = async () => {
    if (!isInitialized) return;

    setIsLoading(true);
    setLoadError(null);
    try {
      const bankList = await fetchBanks();
      setBanks(bankList);
    } catch (error) {
      console.error("Error loading banks:", error);
      setLoadError("banks");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchCardList = async (bank) => {
    if (!isInitialized) return;

    setIsLoading(true);
    setLoadError(null);
    try {
      const cardList = await fetchCards(bank);
      setCards(cardList);
    } catch (error) {
      console.error("Error loading cards:", error);
      setLoadError("cards");
    } finally {
      setIsLoading(false);
    }
  };

  const handleBankChange = (event, newValue) => {
    setNewCard({ ...newCard, bank: newValue, cardName: "" });
    setCardInput("");
    if (newValue) {
      fetchCardList(newValue);
    } else {
      setCards([]);
    }
  };

  const handleCardChange = (event, newValue) => {
    setNewCard((prev) => ({ ...prev, cardName: newValue }));
  };

  const handleNetworkChange = (network) => {
    setNewCard((prev) => ({ ...prev, network }));
  };

  // Messages from this form's own checks, shown as written
  const showFormMessage = (message) => {
    setSnackbar({ open: true, message, severity: "warning" });
  };

  // Leaving a field empties text that isn't in the list (reason "blur"), and clicking
  // "Request it" leaves the field, so keep what was typed for the request
  const keepTyped = (setTyped) => (event, value, reason) => {
    if (reason !== "blur") setTyped(value);
  };

  const handleRetry = () => {
    if (loadError === "cards" && newCard.bank) fetchCardList(newCard.bank);
    else fetchBankList();
  };

  const handleSubmit = () => {
    if (!region) {
      showFormMessage("Your country isn't set yet. Please refresh the page and try again.");
      return;
    }

    if (!newCard.bank || !newCard.cardName) {
      showFormMessage("Please fill in the Bank and Card Name fields.");
      return;
    }

    onAddCard(newCard);
    onClose();
  };

  return (
    <>
      <Dialog
      aria-labelledby="add-card-dialog-title"
        open={open} 
        onClose={onClose} 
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
        <Box sx={{ 
          background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
          color: "white",
          p: 3,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between"
        }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            <AddCardIcon sx={{ fontSize: 32, opacity: 0.9 }} />
            <Typography id="add-card-dialog-title" variant="h5" sx={{
              fontWeight: "bold"
            }}>Add New Card</Typography>
          </Box>
          <IconButton onClick={onClose} aria-label="Close dialog" sx={{ color: "white", opacity: 0.8, '&:hover': { opacity: 1 } }}>
            <CloseIcon />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 3, mt: 2 }}>
          <Stack spacing={3}>
            {/* Bank Selection */}
            {loadError && (
              <Alert
                severity="error"
                action={<Button color="inherit" size="small" onClick={handleRetry}>Retry</Button>}
              >
                {loadError === "cards" ? "Couldn't load the cards for this bank." : "Couldn't load the bank list."}
              </Alert>
            )}

            <Autocomplete
              value={newCard.bank}
              onChange={handleBankChange}
              onInputChange={keepTyped(setBankInput)}
              options={banks}
              disabled={isLoading}
              disableClearable
              renderInput={(params) => (
                <TextField 
                  {...params} 
                  label="Select Bank" 
                  required
                  placeholder="Search for your bank…"
                  helperText="Start typing to search"
                />
              )}
              noOptionsText="No banks found"
            />

            {/* Card Selection */}
            <Autocomplete
              value={newCard.cardName}
              onChange={handleCardChange}
              onInputChange={keepTyped(setCardInput)}
              options={cards}
              disabled={!newCard.bank || isLoading}
              disableClearable
              renderInput={(params) => (
                <TextField 
                  {...params} 
                  label="Select Card" 
                  required
                  placeholder={newCard.bank ? "Search for your card…" : "Select a bank first"}
                />
              )}
              noOptionsText={newCard.bank ? "No cards found for this bank" : "Select a bank first"}
            />

            <Box>
              <Button size="small" onClick={() => setRequestOpen(true)} sx={{ px: 0 }}>
                Can&apos;t find your card? Request it
              </Button>
            </Box>

            {/* Network Selection (Optional) */}
            <Box>
              <Typography variant="subtitle2" sx={{ mb: 1.5, color: 'text.secondary', fontWeight: 600 }}>
                Card Network (Optional)
              </Typography>
              <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: 'background.default' }}>
                <CardNetworkSelector
                  selectedNetwork={newCard.network}
                  onNetworkChange={handleNetworkChange}
                />
              </Paper>
            </Box>
          </Stack>
        </DialogContent>

        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button 
            onClick={onClose}
            sx={{ 
              color: 'text.secondary',
              px: 3
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={!newCard.bank || !newCard.cardName || isLoading}
            sx={{
              px: 4,
              py: 1,
              borderRadius: 2,
              background: `linear-gradient(45deg, ${theme.palette.primary.main} 30%, ${theme.palette.primary.light} 90%)`,
              boxShadow: '0 3px 5px 2px rgba(33, 203, 243, .3)',
            }}
          >
            {isLoading ? <CircularProgress size={24} color="inherit" /> : "Add Card"}
          </Button>
        </DialogActions>
      </Dialog>
      <MissingBankCardForm
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        startOnCard
        initialBank={bankInput || newCard.bank}
        initialCard={cardInput || newCard.cardName}
        initialNetwork={newCard.network}
        onSubmitSuccess={(message, severity) =>
          setSnackbar({ open: true, message, severity: severity || "success" })
        }
      />
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  );
}
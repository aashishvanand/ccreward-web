"use client";

import { useState, useEffect, useRef } from "react";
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
import PropTypes from "prop-types";
import Link from "@/shared/components/NextLink";
import CardNetworkSelector from "./CardNetworkSelector";
import CardSlots, { CARDS_TO_COMPARE } from "./CardSlots";
import { fetchBanks, fetchCards } from "@/core/services/api";
import { useRegion } from "@/core/providers/RegionContext";
import { supportEmailUrl } from "@/core/utils/support";
import MissingBankCardForm from "@/features/calculator/components/ReportForms/MissingBankCardForm";

const visuallyHidden = { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" };

const EMPTY_CARD = { bank: "", cardName: "", network: "" };

const isSameCard = (a, b) => a.bank === b.bank && a.cardName === b.cardName;

/**
 * Adds cards one after another; it stays open until it's closed.
 * cards: the ones already in My Cards, null until they're known
 * onAddCard: resolves to null once the card is added, or to { message, severity, support } when it wasn't
 * onClose: gets the cards added while the dialog was open
 */
export default function AddCardDialog({ open, cards: ownCards, onClose, onAddCard }) {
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

  const [newCard, setNewCard] = useState(EMPTY_CARD);
  const [isSaving, setIsSaving] = useState(false);
  // Why the last card wasn't added: { message, severity, support }
  const [saveError, setSaveError] = useState(null);
  const [added, setAdded] = useState([]);
  // After a card that makes two or more, what's next is asked in place of the form
  const [showNext, setShowNext] = useState(false);
  const bankRef = useRef(null);
  const titleRef = useRef(null);
  // Which list failed to load ("banks" | "cards"), shown inline with a Retry
  const [loadError, setLoadError] = useState(null);
  // What the user typed, to prefill a card request when their card isn't listed
  const [bankInput, setBankInput] = useState("");
  const [cardInput, setCardInput] = useState("");
  const [requestOpen, setRequestOpen] = useState(false);

  useEffect(() => {
    if (open && isInitialized && region) {
      clearForm();
      setAdded([]);
      setShowNext(false);
      fetchBankList();
    }
  }, [open, isInitialized, region]);

  // Focus follows: to the bank for the next card, or to what's next
  useEffect(() => {
    if (added.length === 0) return;
    (showNext ? titleRef : bankRef).current?.focus();
  }, [added.length, showNext]);

  const clearForm = () => {
    setNewCard(EMPTY_CARD);
    setCards([]);
    setBankInput("");
    setCardInput("");
    setSaveError(null);
  };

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
    setSaveError(null);
    setNewCard({ ...newCard, bank: newValue, cardName: "" });
    setCardInput("");
    if (newValue) {
      fetchCardList(newValue);
    } else {
      setCards([]);
    }
  };

  const handleCardChange = (event, newValue) => {
    setSaveError(null);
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

  // The list on the page can be a moment behind the card just added
  const addedCards = [...(ownCards ?? []), ...added.filter((card) => !ownCards?.some((own) => isSameCard(own, card)))];
  const lastAdded = added.at(-1);
  // Not known yet: say nothing about how many are missing
  const needsMore = ownCards !== null && addedCards.length < CARDS_TO_COMPARE;
  const justReady = addedCards.length === CARDS_TO_COMPARE;

  const handleClose = () => onClose(added);

  const handleSubmit = async () => {
    if (!region) {
      showFormMessage("Your country isn't set yet. Please refresh the page and try again.");
      return;
    }

    if (!newCard.bank || !newCard.cardName) {
      showFormMessage("Please fill in the Bank and Card Name fields.");
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    const failure = await onAddCard(newCard);
    setIsSaving(false);
    if (failure) {
      setSaveError(failure);
      return;
    }
    clearForm();
    setAdded((prev) => [...prev, { bank: newCard.bank, cardName: newCard.cardName }]);
    setShowNext(addedCards.length + 1 >= CARDS_TO_COMPARE);
  };

  let title = needsMore ? "Add your cards" : "Add New Card";
  if (showNext) title = justReady ? "Best Card is ready" : "Card added";

  return (
    <>
      <Dialog
      aria-labelledby="add-card-dialog-title"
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
            <Typography id="add-card-dialog-title" ref={titleRef} tabIndex={-1} variant="h5" sx={{
              fontWeight: "bold",
              outline: "none"
            }}>{title}</Typography>
          </Box>
          <IconButton onClick={handleClose} aria-label="Close dialog" sx={{ color: "white", opacity: 0.8, '&:hover': { opacity: 1 } }}>
            <CloseIcon />
          </IconButton>
        </Box>

        {/* On the page before its text, so screen readers announce each card */}
        <Box role="status" sx={visuallyHidden}>
          {lastAdded && `${lastAdded.bank} ${lastAdded.cardName} added to My Cards.`}
        </Box>

        {showNext ? (
          <>
            <DialogContent sx={{ p: 3, mt: 2 }}>
              <Typography sx={{ mb: justReady ? 2 : 0 }}>
                {justReady
                  ? "You have two cards, so you can see which one earns more on any spend."
                  : `${lastAdded.bank} ${lastAdded.cardName} is in My Cards.`}
              </Typography>
              {justReady && (
                <CardSlots
                  cards={addedCards}
                  doneText="In My Cards"
                  emptySlots={[{ title: "Your first card" }, { title: "Your second card" }]}
                />
              )}
            </DialogContent>
            <DialogActions sx={{ p: 3, pt: 0, flexWrap: "wrap", gap: 1 }}>
              <Button onClick={handleClose} sx={{ color: "text.secondary" }}>
                Done
              </Button>
              <Button variant="outlined" onClick={() => setShowNext(false)}>
                Add another
              </Button>
              <Button variant="contained" component={Link} href="/best-card">
                Find my Best Card
              </Button>
            </DialogActions>
          </>
        ) : (
          <>
          <DialogContent sx={{ p: 3, mt: 2 }}>
            <Stack spacing={3}>
              {needsMore && (
                <Box>
                  <Typography sx={{ mb: 2 }}>Best Card compares at least two cards.</Typography>
                  <CardSlots
                    cards={addedCards}
                    doneText={lastAdded ? "Added to My Cards" : "In My Cards"}
                    emptySlots={[
                      { title: "Your first card", text: "Any bank" },
                      { title: "Add one more", text: "Then Best Card is ready" },
                    ]}
                  />
                </Box>
              )}

              {saveError && (
                <Alert severity={saveError.severity}>
                  {saveError.message}
                  {saveError.support && (
                    <>
                      <Typography variant="caption" component="p" sx={{ mt: 1, overflowWrap: "anywhere" }}>
                        Details for support: {saveError.support}
                      </Typography>
                      <Button color="inherit" size="small" href={supportEmailUrl("Couldn't add a card", saveError.support)} sx={{ px: 0 }}>
                        Email support
                      </Button>
                    </>
                  )}
                </Alert>
              )}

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
                disabled={isLoading || isSaving}
                disableClearable
                renderInput={(params) => (
                  <TextField 
                    {...params} 
                    inputRef={bankRef}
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
                disabled={!newCard.bank || isLoading || isSaving}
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
              onClick={handleClose}
              sx={{ 
                color: 'text.secondary',
                px: 3
              }}
            >
              {added.length > 0 ? "Done" : "Cancel"}
            </Button>
            <Button
              onClick={handleSubmit}
              variant="contained"
              disabled={!newCard.bank || !newCard.cardName || isLoading || isSaving}
              sx={{
                px: 4,
                py: 1,
                borderRadius: 2,
                background: `linear-gradient(45deg, ${theme.palette.primary.main} 30%, ${theme.palette.primary.light} 90%)`,
                boxShadow: '0 3px 5px 2px rgba(33, 203, 243, .3)',
              }}
            >
              {isLoading || isSaving ? <CircularProgress size={24} color="inherit" /> : "Add Card"}
            </Button>
          </DialogActions>
          </>
        )}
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

const cardShape = PropTypes.shape({ bank: PropTypes.string, cardName: PropTypes.string });

AddCardDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  cards: PropTypes.arrayOf(cardShape),
  onClose: PropTypes.func.isRequired,
  onAddCard: PropTypes.func.isRequired,
};

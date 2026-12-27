"use client";

import { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  IconButton,
  Stack,
  TextField,
  Paper,
  useTheme,
} from "@mui/material";
import { Close as CloseIcon, CreditCard as CreditCardIcon, Delete as DeleteIcon } from "@mui/icons-material";
import CardNetworkSelector from "./CardNetworkSelector";
import CardDetailFields, { detailFieldId } from "./CardDetailFields";
import { applyDetails, changedDetails, detailErrors, detailsToForm } from "../cardDetails";
import { useRegion } from "@/core/providers/RegionContext";

/**
 * onSave(card, changes) gets only the details changed here, a cleared one as null. It resolves to
 * false when the card couldn't be saved; the dialog then stays open.
 */
const CardDetailsModal = ({ open, onClose, card, onSave, onDelete }) => {
  const theme = useTheme();
  const { region } = useRegion();
  const [cardDetails, setCardDetails] = useState(null);
  const [form, setForm] = useState(null);
  // Fields the user has left, which may show their error
  const [touched, setTouched] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  // Counts openings and closings, so a slow save can't close or unlock a dialog opened after it
  const session = useRef(0);

  useEffect(() => {
    session.current += 1;
    if (card && open) {
      // A card saved without a network stays without one until the user picks it
      setCardDetails({ ...card });
      setForm(detailsToForm(card));
      setTouched({});
      setIsSaving(false);
    }
  }, [card, open]);

  if (!open || !card || !cardDetails) return null;

  const errors = detailErrors(form, card);
  const shownErrors = Object.fromEntries(Object.entries(errors).filter(([field]) => touched[field]));

  const handleSave = async () => {
    const [firstInvalid] = Object.keys(errors);
    if (firstInvalid) {
      setTouched(Object.fromEntries(Object.keys(errors).map((field) => [field, true])));
      document.getElementById(detailFieldId(firstInvalid))?.focus();
      return;
    }
    const updated = applyDetails(cardDetails, form);
    const changes = changedDetails(card, updated);
    if (!Object.keys(changes).length) {
      onClose();
      return;
    }
    const thisSession = session.current;
    setIsSaving(true);
    let saved = false;
    try {
      saved = await onSave(updated, changes);
    } finally {
      if (session.current === thisSession) {
        setIsSaving(false);
        if (saved !== false) onClose();
      }
    }
  };
  
  const handleDelete = () => {
    if (onDelete && card) {
      if (!window.confirm(`Remove ${card.cardName} from your cards? This cannot be undone.`)) return;
      onDelete(card.bank, card.cardName);
      onClose();
    }
  };
  
  const handleNetworkChange = (network) => { 
    setCardDetails(prev => ({ ...prev, network })); 
  };

  return (
    <Dialog
      aria-labelledby="card-details-dialog-title"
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
          <CreditCardIcon sx={{ fontSize: 32, opacity: 0.9 }} />
          <Typography id="card-details-dialog-title" variant="h5" sx={{
            fontWeight: "bold"
          }}>Card Details</Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="Close dialog" sx={{ color: "white", opacity: 0.8, '&:hover': { opacity: 1 } }}>
          <CloseIcon />
        </IconButton>
      </Box>
      {/* Edits made while saving would be lost when the dialog closes */}
      <DialogContent inert={isSaving} sx={{ p: 3, mt: 2 }}>
        <Stack spacing={3}>
          <TextField
            label="Bank"
            value={cardDetails.bank}
            fullWidth
            disabled
            variant="outlined"
            slotProps={{
              input: {
                readOnly: true,
              }
            }}
          />
          <TextField
            label="Card Name"
            value={cardDetails.cardName}
            fullWidth
            disabled
            variant="outlined"
            slotProps={{
              input: {
                readOnly: true,
              }
            }}
          />
          
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1.5, color: 'text.secondary', fontWeight: 600 }}>
              Card Network
            </Typography>
            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, bgcolor: 'background.default' }}>
              <CardNetworkSelector
                selectedNetwork={cardDetails.network}
                onNetworkChange={handleNetworkChange}
              />
            </Paper>
          </Box>

          <CardDetailFields
            form={form}
            errors={shownErrors}
            onChange={(field, value) => setForm((prev) => ({ ...prev, [field]: value }))}
            onBlur={(field) => setTouched((prev) => ({ ...prev, [field]: true }))}
            region={card.country?.toUpperCase() || region}
            savedSince={card.since}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 0, justifyContent: "space-between" }}>
        <Button 
          onClick={handleDelete} 
          disabled={isSaving}
          color="error"
          startIcon={<DeleteIcon />}
          sx={{ 
            px: 2,
            borderRadius: 2,
            '&:hover': { bgcolor: 'error.lighter' }
          }}
        >
          Delete Card
        </Button>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button 
            onClick={onClose}
            sx={{ color: 'text.secondary' }}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={isSaving}
            variant="contained"
            sx={{
              px: 4,
              borderRadius: 2,
              background: `linear-gradient(45deg, ${theme.palette.primary.main} 30%, ${theme.palette.primary.light} 90%)`,
              boxShadow: '0 3px 5px 2px rgba(33, 203, 243, .3)',
            }}
          >
            {isSaving ? "Saving…" : "Save Changes"}
          </Button>
        </Box>
      </DialogActions>
    </Dialog>
  );
};

export default CardDetailsModal;

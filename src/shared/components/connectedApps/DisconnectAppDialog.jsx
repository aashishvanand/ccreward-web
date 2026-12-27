"use client";

import { useState } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import { revokeMcpOAuthGrant } from "@/core/services/mcpApi";
import { isTelegramBotGrant } from "@/core/utils/telegramBot";

/**
 * Asks before disconnecting an OAuth app, then does it. Mount it only while it's open.
 * grants: usually one; all of them are disconnected.
 */
function DisconnectAppDialog({ name, grants, onClose, onDisconnected }) {
  const [revoking, setRevoking] = useState(false);
  const [error, setError] = useState(null);
  const isTelegramBot = grants.every(isTelegramBotGrant);

  const handleDisconnect = async () => {
    setRevoking(true);
    setError(null);
    try {
      for (const grant of grants) await revokeMcpOAuthGrant(grant.id);
      onDisconnected?.();
      onClose();
    } catch (err) {
      setError(err.message || "Failed to disconnect. Please try again.");
      setRevoking(false);
    }
  };

  return (
    <Dialog open onClose={() => !revoking && onClose()} aria-labelledby="disconnect-app-title">
      <DialogTitle id="disconnect-app-title">Disconnect {name}?</DialogTitle>
      <DialogContent>
        <DialogContentText>
          {isTelegramBot
            ? "The bot loses access to your ccreward account within a few minutes. Your account and saved cards are not affected, and you can connect it again at any time."
            : "It loses access to ccreward right away and has to sign in again to reconnect. Your API key and credits are not affected."}
        </DialogContentText>
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={revoking}>
          Cancel
        </Button>
        <Button
          onClick={handleDisconnect}
          color="error"
          variant="contained"
          disabled={revoking}
          startIcon={revoking ? <CircularProgress size={16} color="inherit" /> : null}
        >
          Disconnect
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default DisconnectAppDialog;

"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  Button,
  Stack,
  Box,
  Typography,
  CircularProgress,
  Alert,
} from "@mui/material";
import {
  Share as ShareIcon,
  ContentCopy as CopyIcon,
  Download as DownloadIcon,
} from "@mui/icons-material";
import PropTypes from "prop-types";

const FILE_NAME = "ccreward-collection.png";
const TIMEOUT_MS = 30000;

const toFile = (picture) => new File([picture], FILE_NAME, { type: "image/png" });

// Not every browser that can share links can share a picture
const canSharePicture = (picture) => {
  try {
    return Boolean(navigator.share && navigator.canShare?.({ files: [toFile(picture)] }));
  } catch {
    return false;
  }
};

const canCopyPicture = () =>
  typeof ClipboardItem !== "undefined" && Boolean(navigator.clipboard?.write);

/**
 * Shows the picture of the cards, then shares, copies or saves it.
 * getPicture: resolves to the PNG as a Blob
 * onResult: told how each share, copy or download went, as (method, error)
 */
const ShareDialog = ({ open, onClose, getPicture, onResult }) => {
  const [attempt, setAttempt] = useState(0);
  const [picture, setPicture] = useState(null);
  const [pictureUrl, setPictureUrl] = useState(null);
  const [pictureError, setPictureError] = useState(null);
  const [copy, setCopy] = useState(null); // "done" | "failed"
  const [shareFailed, setShareFailed] = useState(false);

  // The picture is made each time the dialog opens, and again on Retry
  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setPicture(null);
    setPictureError(null);
    setCopy(null);
    setShareFailed(false);
    const timer = setTimeout(
      () => setPictureError("The picture is taking longer than expected. Please try again."),
      TIMEOUT_MS
    );
    getPicture()
      .then((made) => {
        if (cancelled) return;
        setPicture(made);
        setPictureError(null);
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Error generating image:", error);
        setPictureError("Couldn't make the picture. Please try again.");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- getPicture changes with every render
  }, [open, attempt]);

  useEffect(() => {
    if (!picture) return undefined;
    const url = URL.createObjectURL(picture);
    setPictureUrl(url);
    return () => {
      setPictureUrl(null);
      URL.revokeObjectURL(url);
    };
  }, [picture]);

  const handleShare = async () => {
    setShareFailed(false);
    try {
      await navigator.share({ files: [toFile(picture)] });
      onResult("share");
    } catch (error) {
      // They closed the share window, or it's still open from the last press
      if (error.name === "AbortError" || error.name === "InvalidStateError") return;
      setShareFailed(true);
      onResult("share", error);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": picture })]);
      setCopy("done");
      onResult("copy");
    } catch (error) {
      setCopy("failed");
      onResult("copy", error);
    }
  };

  const handleDownload = () => {
    const link = document.createElement("a");
    link.href = pictureUrl;
    link.download = FILE_NAME;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onResult("download");
  };

  const canShare = picture ? canSharePicture(picture) : false;
  const canCopy = canCopyPicture();
  // One main button: the first way that works here
  let main = "download";
  if (canShare && !shareFailed) main = "share";
  else if (canCopy && copy !== "failed") main = "copy";
  const variantOf = (method) => (method === main ? "contained" : "outlined");

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth aria-labelledby="share-dialog-title">
      <DialogTitle id="share-dialog-title">Share My Cards</DialogTitle>
      <DialogContent>
        {pictureError && (
          <Alert
            severity="error"
            sx={{ mb: 2 }}
            action={
              <Button color="inherit" size="small" onClick={() => setAttempt((count) => count + 1)}>
                Retry
              </Button>
            }
          >
            {pictureError}
          </Alert>
        )}

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 3fr) minmax(0, 2fr)" },
            gap: 3,
            alignItems: "start",
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: 240,
              p: 1,
              border: 1,
              borderColor: "divider",
              borderRadius: 2,
              bgcolor: "background.default",
            }}
          >
            {pictureUrl ? (
              <Box
                component="img"
                src={pictureUrl}
                alt="Your picture, with the name and bank under each card"
                sx={{ display: "block", maxWidth: "100%", maxHeight: { xs: "40vh", md: "60vh" } }}
              />
            ) : (
              !pictureError && (
                <Stack spacing={2} sx={{ alignItems: "center" }}>
                  <CircularProgress aria-label="Making your picture" />
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    Making your picture…
                  </Typography>
                </Stack>
              )
            )}
          </Box>

          <Stack spacing={2}>
            <Box role="status">
              <Typography variant="subtitle1" component="p" sx={{ fontWeight: 600 }}>
                {copy === "done" ? "Paste it into your post" : "This is what people will see"}
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {copy === "done"
                  ? "Your picture is copied. Press ⌘V or Ctrl+V where you want it."
                  : "Card pictures, names and banks only. No card numbers, limits or balances."}
              </Typography>
            </Box>

            {shareFailed && (
              <Alert severity="error">Couldn&apos;t share the picture from here. Copy or download it instead.</Alert>
            )}
            {copy === "failed" && (
              <Alert severity="error">Couldn&apos;t copy the picture. Download it instead.</Alert>
            )}

            {canShare && (
              <Button variant={variantOf("share")} startIcon={<ShareIcon />} onClick={handleShare} fullWidth>
                Share picture
              </Button>
            )}
            {canCopy && (
              <Button
                variant={variantOf("copy")}
                startIcon={<CopyIcon />}
                onClick={handleCopy}
                disabled={!pictureUrl}
                fullWidth
              >
                {copy === "done" ? "Copy again" : "Copy picture"}
              </Button>
            )}
            <Button
              variant={variantOf("download")}
              startIcon={<DownloadIcon />}
              onClick={handleDownload}
              disabled={!pictureUrl}
              fullWidth
            >
              Download
            </Button>
            <Button onClick={onClose} fullWidth>
              Close
            </Button>
          </Stack>
        </Box>
      </DialogContent>
    </Dialog>
  );
};

ShareDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  getPicture: PropTypes.func.isRequired,
  onResult: PropTypes.func.isRequired,
};

export default ShareDialog;

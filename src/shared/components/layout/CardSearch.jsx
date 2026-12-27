"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Alert, IconButton, Snackbar, Tooltip } from "@mui/material";
import ManageSearchIcon from "@mui/icons-material/ManageSearch";

// Loaded on first use: the header is on every page
const CardSearchDialog = dynamic(() => import("./CardSearchDialog"), { ssr: false });
const MissingBankCardForm = dynamic(
  () => import("@/features/calculator/components/ReportForms/MissingBankCardForm"),
  { ssr: false }
);

/**
 * Header button that opens the card search. Signed-in only, like the API: signed-out visitors
 * find the public card pages through the bank and category pages.
 */
const CardSearch = () => {
  const [open, setOpen] = useState(false);
  const [requestedCard, setRequestedCard] = useState(null); // what they searched for, or null
  const [requestOpen, setRequestOpen] = useState(false);
  const [sent, setSent] = useState(null); // { message, severity }

  return (
    <>
      <Tooltip title="Search cards" arrow>
        <IconButton
          color="inherit"
          aria-label="Search cards"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          sx={{ mr: { xs: 1, lg: 0 }, "&:hover": { backgroundColor: "rgba(0, 0, 0, 0.15)" } }}
        >
          <ManageSearchIcon />
        </IconButton>
      </Tooltip>
      {open && (
        <CardSearchDialog
          onClose={() => setOpen(false)}
          onRequestCard={(query) => {
            setOpen(false);
            setRequestedCard(query);
            setRequestOpen(true);
          }}
        />
      )}
      {requestedCard !== null && (
        <MissingBankCardForm
          open={requestOpen}
          onClose={() => setRequestOpen(false)}
          startOnCard
          initialCard={requestedCard}
          onSubmitSuccess={(message, severity) => setSent({ message, severity: severity || "success" })}
        />
      )}
      <Snackbar open={Boolean(sent)} autoHideDuration={6000} onClose={() => setSent(null)}>
        {sent ? <Alert severity={sent.severity} onClose={() => setSent(null)}>{sent.message}</Alert> : undefined}
      </Snackbar>
    </>
  );
};

export default CardSearch;

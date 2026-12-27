"use client";

import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import Link from "@/shared/components/NextLink";
import { REGIONS, useRegion } from "@/core/providers/RegionContext";
import { searchCards } from "@/core/services/api";
import { bankDisplayName } from "@/core/utils/bankNames";
import { cardPath } from "@/core/utils/slug";

// The API's own limits on the search text
const MIN_LENGTH = 2;
const MAX_LENGTH = 100;
const TYPING_PAUSE_MS = 300;

const CardSearchDialog = ({ onClose, onRequestCard }) => {
  const { region } = useRegion();
  const [input, setInput] = useState("");
  const [attempt, setAttempt] = useState(0);
  // The last finished search: { key, results } or { key, error }. Shown only while its key is
  // still what's being asked for, so a slower earlier search never replaces a newer one.
  const [finished, setFinished] = useState(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  const query = input.trim();
  const canSearch = query.length >= MIN_LENGTH && Boolean(region);
  const key = `${region}|${query}|${attempt}`;
  const current = canSearch && finished?.key === key ? finished : null;
  const results = current?.results ?? [];

  useEffect(() => {
    if (!canSearch) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchCards(query, region.toLowerCase(), controller.signal).then(
        (found) => {
          if (found && !controller.signal.aborted) setFinished({ key, results: found });
        },
        (error) => {
          if (!controller.signal.aborted) setFinished({ key, error: error.message });
        }
      );
    }, TYPING_PAUSE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [canSearch, query, region, key]);

  // Enter and the arrow keys go from the box into the results, and the arrows move between them
  const focusResult = (index) => {
    if (index < 0) inputRef.current?.focus();
    else listRef.current?.querySelectorAll("a")[index]?.focus();
  };
  const handleInputKeyDown = (event) => {
    if ((event.key !== "Enter" && event.key !== "ArrowDown") || event.nativeEvent.isComposing || !results.length) return;
    event.preventDefault();
    focusResult(0);
  };
  const handleResultKeyDown = (event, index) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    focusResult(Math.min(index + step, results.length - 1));
  };

  const noResults = current && !current.error && !results.length;
  let status = "";
  if (canSearch && !current) status = "Searching…";
  else if (noResults) status = `No cards found for “${query}”.`;
  else if (results.length) status = `${results.length} ${results.length === 1 ? "card" : "cards"} found`;

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="card-search-title"
      // Near the top, so the results don't move the box while typing
      sx={{ "& .MuiDialog-container": { alignItems: "flex-start" } }}
    >
      <DialogTitle id="card-search-title" sx={{ pr: 7 }}>
        Search cards{region ? ` in ${REGIONS[region] ?? region}` : ""}
      </DialogTitle>
      <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", top: 12, right: 12 }}>
        <CloseIcon />
      </IconButton>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          type="search"
          label="Card name"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleInputKeyDown}
          inputRef={inputRef}
          sx={{ mt: 1 }}
          slotProps={{ htmlInput: { maxLength: MAX_LENGTH, autoComplete: "off", spellCheck: false } }}
        />
        <Typography role="status" variant="body2" sx={{ color: "text.secondary", mt: 1.5, minHeight: 20 }}>
          {status}
        </Typography>
        {current?.error && (
          <Alert
            severity="error"
            sx={{ mt: 1 }}
            action={<Button color="inherit" size="small" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>}
          >
            {current.error}
          </Alert>
        )}
        {noResults && (
          <Box sx={{ mt: 1 }}>
            <Typography sx={{ mb: 1 }}>Check the spelling, or ask us to add the card.</Typography>
            <Button variant="outlined" onClick={() => onRequestCard(query)}>Request this card</Button>
          </Box>
        )}
        {results.length > 0 && (
          <List ref={listRef} aria-label="Cards found" sx={{ mx: -2 }}>
            {results.map(({ bank, card }, index) => (
              <ListItem key={`${bank}|${card}`} disablePadding>
                <ListItemButton
                  component={Link}
                  href={cardPath(region, bank, card)}
                  onClick={onClose}
                  onKeyDown={(event) => handleResultKeyDown(event, index)}
                >
                  <ListItemText primary={card} secondary={bankDisplayName(bank)} />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default CardSearchDialog;

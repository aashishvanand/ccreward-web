"use client";

import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Link as MuiLink,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  TextField,
  Typography,
} from "@mui/material";
import Link from "@/shared/components/NextLink";
import { formatRegionMoney } from "@/core/config/regions";
import { fetchGoalsForCards } from "@/core/services/api";
import { getUserCardsShared } from "@/core/services/userCards";
import { bankDisplayName } from "@/core/utils/bankNames";
import { getCurrencySymbol } from "@/core/utils/currency";
import { cardPath } from "@/core/utils/slug";
import { mccLabel } from "../mccNames";
import { buildMilestoneRows, PERIODS, periodLabel, selectRows } from "../milestoneRows";

const visuallyHidden = { position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)", whiteSpace: "nowrap" };

const COLUMNS = [
  { id: "card", label: "Card" },
  { id: "name", label: "Milestone" },
  { id: "amount", label: "Spend needed" },
  { id: "period", label: "Period" },
];

const STATUS_TEXT = {
  error: "We couldn't find this card, so its milestones aren't shown.",
  failed: "Couldn't load this card's milestones.",
  none: "No milestones listed for this card.",
};

const ExcludedCategories = ({ codes }) => {
  if (!codes.length) return "None listed";
  if (codes.length <= 2) return codes.map(mccLabel).join(", ");
  return (
    <details>
      <Box component="summary" sx={{ cursor: "pointer", py: 0.5 }}>{codes.length} categories</Box>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {codes.map((code) => <li key={code}>{mccLabel(code)}</li>)}
      </Box>
    </details>
  );
};

const cardKey = ({ bank, cardName }) => `${bank}|${cardName}`;

// MilestonesPage gives this a key per account and country, so its state never outlives either
const MilestonesTable = ({ uid, region }) => {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const loadedRef = useRef(new Map()); // results that loaded, by card
  const tableRef = useRef(null);
  const [period, setPeriod] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [sort, setSort] = useState({ sortBy: "card", direction: "ascending" });
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    // Stops the load when the account or country changes
    const controller = new AbortController();
    const { signal } = controller;
    const load = async () => {
      const cards = (await getUserCardsShared(uid, region)).filter((card) => card.bank && card.cardName);
      if (signal.aborted) return;
      // After a partial failure, "Try again" asks only for the cards that didn't load
      const missing = cards.filter((card) => !loadedRef.current.has(cardKey(card)));
      if (missing.length) {
        const results = await fetchGoalsForCards(missing, region.toLowerCase(), { uid, signal });
        if (!results || signal.aborted) return;
        missing.forEach((card, i) => {
          if (!results[i].failed) loadedRef.current.set(cardKey(card), results[i]);
        });
      }
      const all = cards.map((card) => loadedRef.current.get(cardKey(card)) ?? { goals: [], failed: true });
      setRows(buildMilestoneRows(cards, all, bankDisplayName));
      setRetrying(false);
      // The "Try again" button is gone now, so keep keyboard users near the results
      if (attempt > 0 && all.every((result) => !result.failed)) tableRef.current?.focus();
    };
    load().catch((err) => {
      if (signal.aborted) return;
      setRetrying(false);
      // With some cards already shown, the table and its own "Try again" stay
      if (!loadedRef.current.size) setError(err.message || "Couldn't load your milestones. Please try again.");
    });
    return () => controller.abort();
  }, [uid, region, attempt]);

  if (error) {
    return (
      <Alert
        severity="error"
        action={
          <Button
            color="inherit"
            size="small"
            onClick={() => {
              setError("");
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </Button>
        }
      >
        {error}
      </Alert>
    );
  }

  if (!rows) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress aria-label="Loading milestones" />
      </Box>
    );
  }

  if (!rows.length) {
    return (
      <Box sx={{ textAlign: "center", py: 4 }}>
        <Typography sx={{ mb: 2 }}>You haven&apos;t saved any cards for this country yet.</Typography>
        <Button component={Link} href="/my-cards" variant="contained">Add your cards</Button>
      </Box>
    );
  }

  const digits = amountInput.replace(/,/g, "");
  const maxAmount = digits ? Number(digits) : null;
  const filtered = Boolean(period) || maxAmount !== null;
  const shown = selectRows(rows, { period, maxAmount, ...sort });
  const total = rows.filter((row) => row.status === "goal").length;
  const count = shown.filter((row) => row.status === "goal").length;
  const failedCount = rows.filter((row) => row.status === "failed").length;

  const handleSort = ({ id, label }) => {
    const direction = sort.sortBy === id && sort.direction === "ascending" ? "descending" : "ascending";
    setSort({ sortBy: id, direction });
    setAnnouncement(`Sorted by ${label.toLowerCase()}, ${direction}`);
  };

  return (
    <Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, mb: 2, alignItems: "center" }}>
        <TextField
          select
          id="milestone-period"
          label="Period"
          value={period}
          onChange={(event) => setPeriod(event.target.value)}
          size="small"
          sx={{ minWidth: 170 }}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        >
          <MenuItem value="">Any period</MenuItem>
          {PERIODS.filter(({ value }) => rows.some((row) => row.period === value)).map(({ value, label }) => (
            <MenuItem key={value} value={value}>{label}</MenuItem>
          ))}
        </TextField>
        <TextField
          id="milestone-amount"
          label={`Spend needed, up to (${getCurrencySymbol(region)})`}
          value={amountInput}
          onChange={(event) => setAmountInput(event.target.value.replace(/[^\d,]/g, ""))}
          size="small"
          sx={{ minWidth: 240 }}
          slotProps={{ htmlInput: { inputMode: "numeric", autoComplete: "off" } }}
        />
        {filtered && (
          <Button
            onClick={() => {
              setPeriod("");
              setAmountInput("");
            }}
          >
            Clear filters
          </Button>
        )}
        <Typography role="status" variant="body2" sx={{ color: "text.secondary", ml: { md: "auto" } }}>
          {filtered ? `${count} of ${total} milestones` : `${total} ${total === 1 ? "milestone" : "milestones"}`}
        </Typography>
      </Box>
      <Box component="span" role="status" sx={visuallyHidden}>{announcement}</Box>
      {failedCount > 0 && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={
            <Button
              color="inherit"
              size="small"
              loading={retrying}
              onClick={() => {
                setRetrying(true);
                setAttempt((n) => n + 1);
              }}
            >
              Try again
            </Button>
          }
        >
          Couldn&apos;t load milestones for {failedCount} {failedCount === 1 ? "card" : "cards"}.
        </Alert>
      )}

      <TableContainer
        ref={tableRef}
        component={Paper}
        variant="outlined"
        // Scrolls sideways on phones, so it must be reachable by keyboard
        tabIndex={0}
        role="region"
        aria-labelledby="milestones-caption"
      >
        <Table sx={{ minWidth: 860 }}>
          <caption id="milestones-caption">Spend milestones on your saved cards</caption>
          <TableHead>
            <TableRow>
              {COLUMNS.map((column) => {
                const active = sort.sortBy === column.id;
                return (
                  <TableCell
                    key={column.id}
                    component="th"
                    scope="col"
                    aria-sort={active ? sort.direction : undefined}
                    sx={{ fontWeight: 700 }}
                  >
                    <TableSortLabel
                      component="button"
                      type="button"
                      active={active}
                      direction={active && sort.direction === "descending" ? "desc" : "asc"}
                      onClick={() => handleSort(column)}
                      aria-description="Sortable"
                      sx={{
                        font: "inherit",
                        minHeight: 24,
                        // MUI removes the browser's own focus outline
                        "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2, borderRadius: 0.5 },
                      }}
                    >
                      {column.label}
                    </TableSortLabel>
                  </TableCell>
                );
              })}
              <TableCell component="th" scope="col" sx={{ fontWeight: 700 }}>Doesn&apos;t count</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {shown.map((row) => (
              <TableRow key={row.key} sx={{ verticalAlign: "top" }}>
                <TableCell component="th" scope="row">
                  {row.status === "error" ? (
                    row.card
                  ) : (
                    <MuiLink component={Link} href={cardPath(region, row.bank, row.cardName)} underline="hover">
                      {row.card}
                    </MuiLink>
                  )}
                </TableCell>
                {row.status === "goal" ? (
                  <>
                    <TableCell>{row.name}</TableCell>
                    <TableCell>
                      {row.amount === null ? "Not listed" : formatRegionMoney(row.amount, region)}
                      {row.only.length > 0 && (
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                          Only on {row.only.join(", ")}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{periodLabel(row.period) ?? "Not listed"}</TableCell>
                    <TableCell><ExcludedCategories codes={row.excluded} /></TableCell>
                  </>
                ) : (
                  <TableCell colSpan={4} sx={{ color: row.status === "none" ? "text.secondary" : "error.main" }}>
                    {STATUS_TEXT[row.status]}
                  </TableCell>
                )}
              </TableRow>
            ))}
            {!shown.length && (
              <TableRow>
                <TableCell colSpan={5}>No milestones match these filters.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <Typography variant="body2" sx={{ color: "text.secondary", mt: 2 }}>
        Numbers in brackets are merchant category codes (MCCs). Check your bank&apos;s terms for the latest rules.
      </Typography>
    </Box>
  );
};

export default MilestonesTable;

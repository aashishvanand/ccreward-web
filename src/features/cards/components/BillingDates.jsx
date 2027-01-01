"use client";

import { useEffect, useState } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Divider,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { CalendarMonth as CalendarIcon, ExpandMore as ExpandMoreIcon } from "@mui/icons-material";
import { useDayCheck } from "@/core/hooks/useDayCheck";
import { bankDisplayName } from "@/core/utils/bankNames";
import { cardId } from "@/core/utils/cardValues";
import { loadDueDays, MAX_DUE_DAYS, saveDueDays } from "@/core/utils/dueDays";
import { calendarDay, daysUntil, upcomingDates } from "../billingDates";
import { accountTag, billsCalendar } from "../billsCalendar";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

const dateWithDays = (date, today) => {
  const days = daysUntil(date, today);
  const when = days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  return `${dateFormat.format(date)} (${when})`;
};

const cardLabel = ({ bank, cardName }) => `${bankDisplayName(bank)} ${cardName}`;

/** Today, kept right on a page left open into a later day. */
const useToday = () => {
  const [today, setToday] = useState(() => calendarDay());
  useDayCheck(() => setToday((shown) => (daysUntil(calendarDay(), shown) === 0 ? shown : calendarDay())));
  return today;
};

const downloadCalendar = (text) => {
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "ccreward-bills.ics";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Safari starts the download a moment after the click
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

/**
 * When each card's next statement comes and its bill is due, soonest first. Give it a key with the
 * account and country: the days to pay are read once, and again when dueDaysVersion changes.
 * onAddStatementDay(card): opens the card's details.
 */
const BillingDates = ({ cards, uid, region, dueDaysVersion, onAddStatementDay }) => {
  const today = useToday();
  const [dueDays, setDueDays] = useState(() => loadDueDays(uid, region));
  useEffect(() => {
    if (dueDaysVersion) setDueDays(loadDueDays(uid, region));
  }, [dueDaysVersion, uid, region]);
  const dueDaysOf = (card) => dueDays[cardId(card)];

  const rows = upcomingDates(cards, dueDaysOf, today);
  const bills = rows.filter(({ due }) => due);
  const [first] = rows;
  const isBillFirst = first?.due && first.due <= first.statement;

  return (
    // Which cards someone has, and when they pay, stay out of Clarity's recordings
    <Accordion variant="outlined" disableGutters data-clarity-mask="true" sx={{ mb: 3, borderRadius: 2, "&::before": { display: "none" } }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />} aria-controls="billing-dates-content" id="billing-dates-header">
        <Box>
          <Typography component="span" sx={{ display: "block", fontWeight: 600 }}>Statement and due dates</Typography>
          <Typography component="span" variant="body2" sx={{ display: "block", color: "text.secondary" }}>
            {first?.statement
              ? `Next: ${cardLabel(first.card)} ${isBillFirst ? "bill due" : "statement"} ${dateWithDays(isBillFirst ? first.due : first.statement, today)}`
              : "Add a card's statement day to see its dates"}
          </Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails>
        <Stack component="ul" divider={<Divider component="li" aria-hidden="true" />} spacing={2} sx={{ listStyle: "none", p: 0, m: 0 }}>
          {rows.map(({ card, statement, due }) => (
            <Box
              component="li"
              key={cardId(card)}
              sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 2 }}
            >
              <Box sx={{ flex: "1 1 240px", minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600 }}>{cardLabel(card)}</Typography>
                {due && <Typography variant="body2">Bill due: {dateWithDays(due, today)}</Typography>}
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  {statement ? `Next statement: ${dateWithDays(statement, today)}` : "No statement day yet"}
                </Typography>
              </Box>
              {statement ? (
                <TextField
                  select
                  size="small"
                  label="Bill is due"
                  value={dueDaysOf(card) ?? ""}
                  onChange={(event) =>
                    setDueDays(saveDueDays(uid, region, cardId(card), Number(event.target.value) || undefined))
                  }
                  slotProps={{
                    select: { native: true },
                    inputLabel: { shrink: true },
                    htmlInput: { "aria-label": `Bill is due, ${cardLabel(card)}` },
                  }}
                  sx={{ width: 230 }}
                >
                  <option value="">Not set</option>
                  {Array.from({ length: MAX_DUE_DAYS }, (_, index) => index + 1).map((days) => (
                    <option key={days} value={days}>
                      {days} {days === 1 ? "day" : "days"} after statement
                    </option>
                  ))}
                </TextField>
              ) : (
                <Button
                  variant="outlined"
                  size="small"
                  aria-label={`Add statement day, ${cardLabel(card)}`}
                  onClick={() => onAddStatementDay(card)}
                >
                  Add statement day
                </Button>
              )}
            </Box>
          ))}
        </Stack>
        <Typography variant="body2" sx={{ mt: 3, color: "text.secondary" }}>
          These dates are worked out, and banks can move them by a day or two, so check your statement.
          The days to pay are kept in this browser until you sign out.
        </Typography>
        {bills.length > 0 && (
          <Box sx={{ mt: 2 }}>
            <Button
              variant="contained"
              startIcon={<CalendarIcon />}
              onClick={() => {
                const owner = `${accountTag(uid)}_${region}`;
                downloadCalendar(billsCalendar(bills.map(({ card }) => ({ card, dueDays: dueDaysOf(card) })), owner, today));
              }}
            >
              Add to calendar
            </Button>
            <Typography variant="body2" sx={{ mt: 1, color: "text.secondary" }}>
              Downloads a file with the next 12 due dates of each card that has one. Open it in your calendar app.
            </Typography>
          </Box>
        )}
      </AccordionDetails>
    </Accordion>
  );
};

export default BillingDates;

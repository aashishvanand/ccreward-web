"use client";

import {
  Box,
  Checkbox,
  FormControlLabel,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { getCurrencySymbol } from "@/core/utils/currency";
import { MONTHS, parseSince, sinceYears } from "../cardDetails";

export const detailFieldId = (field) => `card-details-${field}`;

/**
 * The optional details of a saved card.
 * form: values from detailsToForm. errors: { field: message } to show.
 * savedSince: the stored "member since", shown when the form can't read it.
 */
const CardDetailFields = ({ form, errors, onChange, onBlur, region, savedSince }) => {
  const field = (name) => ({
    id: detailFieldId(name),
    value: form[name],
    onChange: (event) => onChange(name, event.target.value),
    onBlur: () => onBlur(name),
    error: Boolean(errors[name]),
    fullWidth: true,
    autoComplete: "off",
  });
  const nativeSelect = {
    select: { native: true },
    inputLabel: { shrink: true },
  };
  // e.g. a month the app saved in a language this browser doesn't list
  const saved = parseSince(savedSince);
  const unreadSince =
    savedSince && !(saved.month && saved.year)
    && form.sinceMonth === saved.month && form.sinceYear === saved.year;

  return (
    // Card details stay out of Clarity's session recordings
    <Stack role="group" aria-labelledby="card-details-optional" spacing={2.5} data-clarity-mask="true">
      <Box>
        <Typography id="card-details-optional" variant="subtitle2" sx={{ color: "text.secondary", fontWeight: 600 }}>
          More details (optional)
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
          Fill in only what you want. These are saved to your account and shared with the ccreward apps.
        </Typography>
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2.5 }}>
        <TextField
          {...field("lastFourDigits")}
          label="Last four digits"
          helperText={errors.lastFourDigits || "Never the full card number."}
          slotProps={{ htmlInput: { inputMode: "numeric" } }}
        />
        <TextField
          {...field("billingDate")}
          label="Statement day"
          helperText={errors.billingDate || "Day of the month, 1 to 31."}
          slotProps={{ htmlInput: { inputMode: "numeric" } }}
        />
      </Box>

      <TextField
        {...field("limit")}
        label="Credit limit"
        helperText={errors.limit}
        slotProps={{
          htmlInput: { inputMode: "decimal" },
          input: {
            startAdornment: <InputAdornment position="start">{getCurrencySymbol(region)}</InputAdornment>,
          },
        }}
      />

      <Box>
        <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 2.5 }}>
          <TextField
            {...field("sinceMonth")}
            select
            label="Member since: month"
            helperText={errors.sinceMonth}
            slotProps={nativeSelect}
          >
            <option value="">Not set</option>
            {MONTHS.map((month, index) => (
              <option key={month} value={index + 1}>{month}</option>
            ))}
          </TextField>
          <TextField
            {...field("sinceYear")}
            select
            label="Member since: year"
            helperText={errors.sinceYear}
            slotProps={nativeSelect}
          >
            <option value="">Not set</option>
            {sinceYears(form.sinceYear).map((year) => (
              <option key={year} value={year}>{year}</option>
            ))}
          </TextField>
        </Box>
        {unreadSince && (
          <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.5 }}>
            Saved in the app as &quot;{savedSince}&quot;. It stays that way unless you change it here.
          </Typography>
        )}
      </Box>

      <FormControlLabel
        control={
          <Checkbox
            checked={form.noAnnualFee}
            onChange={(event) => onChange("noAnnualFee", event.target.checked)}
          />
        }
        label="No annual fee (lifetime free)"
      />
    </Stack>
  );
};

export default CardDetailFields;

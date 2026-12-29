"use client";

import { useLayoutEffect, useRef, useState } from "react";
import {
  Box,
  TextField,
  Select,
  MenuItem,
  InputAdornment,
  IconButton,
  Typography,
  ListSubheader,
} from "@mui/material";
import { Clear, KeyboardArrowDown } from "@mui/icons-material";
import PropTypes from "prop-types";
import {
  SUPPORTED_CURRENCIES,
  getCurrencySymbol,
  getCurrencyName,
  getNativeCurrency,
  groupAmount,
  isValidAmount,
  parseAmountInput,
} from "@/core/utils/currency";
import { useRegion } from "@/core/providers/RegionContext";

const CurrencyAmountField = ({
  currency,
  onCurrencyChange,
  amount,
  onAmountChange,
  disabled = false,
}) => {
  const { region } = useRegion();
  const nativeCurrency = getNativeCurrency(region);
  // Validation feedback only appears once the user has left the field, never
  // on page load or while they are typing.
  const [touched, setTouched] = useState(false);
  const isInvalid = touched && !disabled && !isValidAmount(amount);

  // The commas move as digits come and go, so put the cursor back after the same digit
  const inputRef = useRef(null);
  const [cursor, setCursor] = useState(null); // { digits, pastComma }, digits being those before it
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!cursor || !input || document.activeElement !== input) return;
    let position = 0;
    for (let digits = 0; digits < cursor.digits && position < input.value.length; position++) {
      if (input.value[position] !== ",") digits++;
    }
    if (cursor.pastComma && input.value[position] === ",") position++;
    input.setSelectionRange(position, position);
  }, [cursor]);

  const handleAmountChange = (event) => {
    const { value, selectionStart } = event.target;
    const next = parseAmountInput(value);
    // Not an amount: leave what was there, with the cursor where it was before the typing
    const kept = next ?? amount;
    const after = value.slice(selectionStart).replace(/[^\d.]/g, "").length;
    setCursor({
      digits: Math.max(0, kept.length - after),
      // Delete in front of a comma steps over it, or the comma would come back and block the key
      pastComma: event.nativeEvent.inputType === "deleteContentForward",
    });
    if (next !== null) onAmountChange(next);
  };

  // Native currency first, then the rest alphabetically
  const sortedCurrencies = [
    nativeCurrency,
    ...SUPPORTED_CURRENCIES.filter((c) => c !== nativeCurrency).sort(),
  ];

  return (
    <Box sx={{ display: "flex", gap: 0, alignItems: "flex-start" }}>
      {/* Currency selector — ~20% width */}
      <Select
        inputProps={{ "aria-label": "Currency" }}
        value={currency}
        onChange={(e) => onCurrencyChange(e.target.value)}
        disabled={disabled}
        IconComponent={KeyboardArrowDown}
        renderValue={(val) => (
          <Typography
            variant="body1"
            sx={{ fontWeight: 500, whiteSpace: "nowrap" }}
          >
            {getCurrencySymbol(val)} {val}
          </Typography>
        )}
        sx={{
          minWidth: 110,
          maxWidth: 130,
          borderTopRightRadius: 0,
          borderBottomRightRadius: 0,
          "& .MuiOutlinedInput-notchedOutline": {
            borderRight: 0,
          },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderRight: 0,
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderRight: 0,
          },
        }}
      >
        <ListSubheader sx={{ lineHeight: "32px" }}>
          Default
        </ListSubheader>
        <MenuItem value={nativeCurrency}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 28 }}>
              {getCurrencySymbol(nativeCurrency)}
            </Typography>
            <Typography variant="body2">
              {nativeCurrency} - {getCurrencyName(nativeCurrency)}
            </Typography>
          </Box>
        </MenuItem>
        <ListSubheader sx={{ lineHeight: "32px" }}>
          Other currencies
        </ListSubheader>
        {sortedCurrencies
          .filter((c) => c !== nativeCurrency)
          .map((code) => (
            <MenuItem key={code} value={code}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 600, minWidth: 28 }}
                >
                  {getCurrencySymbol(code)}
                </Typography>
                <Typography variant="body2">
                  {code} - {getCurrencyName(code)}
                </Typography>
              </Box>
            </MenuItem>
          ))}
      </Select>

      {/* Amount input — fills remaining ~80% */}
      <TextField
        fullWidth
        label="Spent Amount"
        value={groupAmount(amount, currency)}
        onChange={handleAmountChange}
        onBlur={() => setTouched(true)}
        required
        disabled={disabled}
        // MUI sets aria-invalid from `error` and only links the helper text via
        // aria-describedby while it is rendered, so screen readers hear the
        // same error, at the same time, as sighted users see it.
        error={isInvalid}
        helperText={
          isInvalid
            ? amount
              ? "Error: enter an amount of 1 or more."
              : "Error: enter an amount to calculate."
            : undefined
        }
        slotProps={{
          input: {
            endAdornment: amount && (
              <InputAdornment position="end">
                <IconButton
                  aria-label="clear spent amount"
                  onClick={() => onAmountChange("")}
                  edge="end"
                  size="small"
                >
                  <Clear />
                </IconButton>
              </InputAdornment>
            ),
          },
          // Text, not type="number", which can't show commas and changes when scrolled over
          htmlInput: { ref: inputRef, inputMode: "decimal", autoComplete: "off" },
        }}
        sx={{
          "& .MuiOutlinedInput-root": {
            borderTopLeftRadius: 0,
            borderBottomLeftRadius: 0,
          },
        }}
      />
    </Box>
  );
};

CurrencyAmountField.propTypes = {
  currency: PropTypes.string.isRequired,
  onCurrencyChange: PropTypes.func.isRequired,
  amount: PropTypes.string.isRequired,
  onAmountChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
};

export default CurrencyAmountField;

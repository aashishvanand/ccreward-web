"use client";

import { useId } from "react";
import {
  FormControl,
  FormLabel,
  InputLabel,
  RadioGroup,
  FormControlLabel,
  Radio,
  Select,
  MenuItem,
  Checkbox,
  Box,
  Tooltip,
  IconButton,
  Typography,
  FormGroup,
} from "@mui/material";
import InfoIcon from "@mui/icons-material/Info";
import { isQuestionAsked } from "@/core/utils/cardAnswers";

// The legend must be the fieldset's first child to name the group. Floating it opts out of the
// browser's special legend layout, so the help button can sit next to it.
const fieldsetSx = {
  mt: 2,
  width: "100%",
  flexDirection: "row",
  flexWrap: "wrap",
  alignItems: "center",
  "& > legend": { float: "left" },
};

const HelpTooltip = ({ input }) =>
  input.helperText ? (
    <Tooltip title={input.helperText}>
      <IconButton size="small" aria-label={`Info: ${input.label}`} sx={{ minWidth: 44, minHeight: 44 }}>
        <InfoIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  ) : null;

export const AnswersKeptNote = () => (
  <Typography variant="body2" sx={{ mt: 1, color: "text.secondary" }}>
    Your answers are kept in this browser until the end of the month.
  </Typography>
);

/**
 * onChange(name, value, question): the answer just picked.
 * savedNames: a Set of the questions answered from an earlier visit.
 * keptNote: false when the page shows AnswersKeptNote once for several cards.
 */
const DynamicCardInputs = ({
  cardConfig,
  onChange,
  currentInputs,
  selectedMcc,
  savedNames,
  keptNote = true,
}) => {
  const dynamicInputs = Array.isArray(cardConfig)
    ? cardConfig
    : cardConfig?.questions || [];
  // Several cards can ask the same question on one page (Best Card), and radios that share a
  // name are one group to the browser
  const idPrefix = useId();

  const handleInputChange = (input, value) => {
    if (value === "true") {
      value = true;
    } else if (value === "false") {
      value = false;
    }
    onChange(input.name, value, input);
  };

  const savedNote = (input) =>
    savedNames?.has(input.name) && (
      <Typography variant="caption" sx={{ flexBasis: "100%", color: "text.secondary" }}>
        Filled in from your last answer
      </Typography>
    );

  const renderInput = (input) => {
    if (!isQuestionAsked(input, currentInputs, selectedMcc?.mcc, dynamicInputs)) {
      return null;
    }

    switch (input.type) {
      case "radio":
        return (
          <FormControl
            key={input.name}
            component="fieldset"
            sx={fieldsetSx}
          >
            <FormLabel component="legend">{input.label}</FormLabel>
            <HelpTooltip input={input} />
            <RadioGroup
              name={`${idPrefix}${input.name}`}
              value={String(currentInputs[input.name] ?? input.value)}
              onChange={(e) => handleInputChange(input, e.target.value)}
              row
              sx={{ flexBasis: "100%" }}
            >
              {input.options.map((option, optionIndex) => (
                <FormControlLabel
                  key={optionIndex}
                  value={String(option.value)}
                  control={<Radio />}
                  label={option.label}
                />
              ))}
            </RadioGroup>
            {savedNote(input)}
          </FormControl>
        );
      case "select":
        return (
          <Box key={input.name} sx={{ mt: 2, display: "flex", alignItems: "center" }}>
            <FormControl fullWidth>
              {/* shrink: displayEmpty always shows a value ("None") */}
              <InputLabel id={`${idPrefix}${input.name}`} shrink>{input.label}</InputLabel>
              <Select
                labelId={`${idPrefix}${input.name}`}
                label={input.label}
                notched
                value={currentInputs[input.name] ?? input.value ?? ""}
                onChange={(e) => handleInputChange(input, e.target.value)}
                displayEmpty
              >
                <MenuItem value="">
                  <em>None</em>
                </MenuItem>
                {input.options.map((option, optionIndex) => (
                  <MenuItem key={optionIndex} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
              {savedNote(input)}
            </FormControl>
            <HelpTooltip input={input} />
          </Box>
        );
      case "checkbox":
        return (
          <FormControl
            key={input.name}
            component="fieldset"
            sx={fieldsetSx}
          >
            <FormLabel component="legend">{input.label}</FormLabel>
            <HelpTooltip input={input} />
            <FormGroup sx={{ flexBasis: "100%" }}>
              {input.options.map((option, optionIndex) => (
                <FormControlLabel
                  key={optionIndex}
                  control={
                    <Checkbox
                      checked={Boolean(
                        currentInputs[input.name] === option.value
                      )}
                      onChange={(e) => {
                        handleInputChange(
                          input,
                          e.target.checked ? option.value : null
                        );
                      }}
                    />
                  }
                  label={option.label}
                />
              ))}
            </FormGroup>
            {savedNote(input)}
          </FormControl>
        );
      default:
        return null;
    }
  };

  const rendered = dynamicInputs.map((input) => renderInput(input)).filter(Boolean);
  if (!rendered.length) return null;

  return (
    <>
      {rendered}
      {keptNote && <AnswersKeptNote />}
    </>
  );
};

export default DynamicCardInputs;

"use client";

import { useEffect, useId, useRef } from "react";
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
  FormGroup,
} from "@mui/material";
import InfoIcon from "@mui/icons-material/Info";
import { deepEqual } from "@/core/utils/functions";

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

const DynamicCardInputs = ({
  cardConfig,
  onChange,
  currentInputs,
  selectedMcc,
}) => {
  const dynamicInputs = Array.isArray(cardConfig)
    ? cardConfig
    : cardConfig?.questions || [];
  // Several cards can ask the same question on one page (Best Card)
  const idPrefix = useId();
  const prevInputsRef = useRef(dynamicInputs);

  useEffect(() => {
    if (!deepEqual(dynamicInputs, prevInputsRef.current)) {
      Object.keys(currentInputs).forEach((key) => {
        onChange(key, undefined);
      });
      prevInputsRef.current = dynamicInputs;
    }
  }, [dynamicInputs, currentInputs, onChange]);

  const handleInputChange = (inputName, value) => {
    if (value === "true") {
      value = true;
    } else if (value === "false") {
      value = false;
    }
    onChange(inputName, value);
  };

  const shouldDisplayQuestion = (input) => {
    if (!input.dependsOn) return true;
    const { question: dependentQuestion, value: dependentValue } =
      input.dependsOn;

    if (!(dependentQuestion in currentInputs)) return false;

    const currentValue = currentInputs[dependentQuestion];

    if (typeof dependentValue === "boolean") {
      return currentValue === dependentValue;
    } else {
      return String(currentValue) === String(dependentValue);
    }
  };

  const isInputApplicable = (input) => {
    if (!input.applicableMCCs || input.applicableMCCs.length === 0) {
      return true;
    }
    return selectedMcc && input.applicableMCCs.includes(selectedMcc.mcc);
  };

  const renderInput = (input) => {
    if (!isInputApplicable(input) || !shouldDisplayQuestion(input)) {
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
              name={input.name}
              value={String(currentInputs[input.name] ?? input.value)}
              onChange={(e) => handleInputChange(input.name, e.target.value)}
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
                onChange={(e) => handleInputChange(input.name, e.target.value)}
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
                          input.name,
                          e.target.checked ? option.value : null
                        );
                      }}
                    />
                  }
                  label={option.label}
                />
              ))}
            </FormGroup>
          </FormControl>
        );
      default:
        return null;
    }
  };

  return <>{dynamicInputs.map((input) => renderInput(input))}</>;
};

export default DynamicCardInputs;

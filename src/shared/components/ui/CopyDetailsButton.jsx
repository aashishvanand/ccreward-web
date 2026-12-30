"use client";

import { useState } from "react";
import PropTypes from "prop-types";
import { Button } from "@mui/material";

const LABELS = { idle: "Copy details", done: "Copied", failed: "Couldn't copy" };

/** Copies the details support asks for. inline: lines up with the text above it. */
const CopyDetailsButton = ({ details, inline = false }) => {
  const [state, setState] = useState("idle");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(details);
      setState("done");
    } catch {
      setState("failed"); // the browser doesn't allow it; the code is in the message too
    }
  };

  return (
    <Button color="inherit" size="small" onClick={handleCopy} aria-live="polite" sx={{ whiteSpace: "nowrap", ...(inline && { px: 0 }) }}>
      {LABELS[state]}
    </Button>
  );
};

CopyDetailsButton.propTypes = { details: PropTypes.string.isRequired, inline: PropTypes.bool };

export default CopyDetailsButton;

"use client";

import PropTypes from "prop-types";
import { Button, IconButton } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { supportEmailUrl } from "@/core/utils/support";

/** An Alert's `action` for a problem support may need to look at. A custom action replaces the close button, so it has its own; leave out onClose for an Alert that stays. */
const SupportAction = ({ subject, details, onClose }) => (
  <>
    <Button color="inherit" size="small" href={supportEmailUrl(subject, details)} sx={{ whiteSpace: "nowrap" }}>
      Contact support
    </Button>
    {onClose && (
      <IconButton aria-label="Close" color="inherit" size="small" onClick={onClose}>
        <CloseIcon fontSize="small" />
      </IconButton>
    )}
  </>
);

SupportAction.propTypes = {
  subject: PropTypes.string.isRequired,
  details: PropTypes.string.isRequired,
  onClose: PropTypes.func,
};

export default SupportAction;

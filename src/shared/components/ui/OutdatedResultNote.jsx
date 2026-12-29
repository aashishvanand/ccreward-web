"use client";

import { Box, Button, Chip, Typography } from "@mui/material";
import HistoryIcon from "@mui/icons-material/History";
import PropTypes from "prop-types";

/**
 * Says that the result under it is for earlier details. Render it for as long as there is a
 * result, with message only once it's out of date: the status region has to be on the page
 * before its text for screen readers to announce it. The message itself isn't announced, since
 * it changes with every digit typed.
 */
const OutdatedResultNote = ({ message, backLabel, onBack }) => (
  <Box
    sx={
      message
        ? (theme) => ({
            p: 2,
            borderRadius: 2,
            bgcolor: `rgba(${theme.vars.palette.warning.mainChannel} / 0.12)`,
          })
        : undefined
    }
  >
    <Box role="status">
      {message && <Chip icon={<HistoryIcon />} label="Out of date" variant="outlined" size="small" sx={{ fontWeight: 600 }} />}
    </Box>
    {message && (
      <>
        <Typography variant="body2" sx={{ mt: 1 }}>
          {message}
        </Typography>
        <Button size="small" onClick={onBack} sx={{ mt: 0.5, px: 0 }}>
          {backLabel}
        </Button>
      </>
    )}
  </Box>
);

OutdatedResultNote.propTypes = {
  message: PropTypes.string,
  backLabel: PropTypes.string,
  onBack: PropTypes.func.isRequired,
};

export default OutdatedResultNote;

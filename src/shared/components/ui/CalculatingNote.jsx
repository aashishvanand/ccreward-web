"use client";

import PropTypes from "prop-types";
import { Button, CircularProgress, Paper, Stack, Typography } from "@mui/material";

/** Shown while a calculation runs (Figma: Calculator / Calculating): what is being worked out, and a way to stop. */
const CalculatingNote = ({ title = "Working out your rewards…", detail, onCancel }) => (
  <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
    <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
      <CircularProgress size={24} aria-hidden="true" />
      <Stack role="status" sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>{title}</Typography>
        {detail && (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>{detail}</Typography>
        )}
      </Stack>
      <Button size="small" onClick={onCancel}>Cancel</Button>
    </Stack>
  </Paper>
);

CalculatingNote.propTypes = {
  title: PropTypes.string,
  detail: PropTypes.string,
  onCancel: PropTypes.func.isRequired,
};

export default CalculatingNote;

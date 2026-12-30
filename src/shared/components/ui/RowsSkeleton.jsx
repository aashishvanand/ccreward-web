"use client";

import PropTypes from "prop-types";
import { Box, Skeleton, Stack } from "@mui/material";

/**
 * Row-shaped placeholders for a list that is loading (Figma: Loading skeleton).
 * label: what is loading, for screen readers. Leave it out when something beside it already says so.
 */
const RowsSkeleton = ({ rows = 3, label }) => (
  <Stack spacing={2} {...(label ? { role: "status", "aria-label": label } : { "aria-hidden": true })}>
    {Array.from({ length: rows }, (_, index) => (
      <Stack key={index} direction="row" spacing={2} sx={{ alignItems: "center" }}>
        <Skeleton variant="rounded" width={76} height={48} sx={{ flexShrink: 0 }} />
        <Box sx={{ flexGrow: 1 }}>
          <Skeleton width="60%" />
          <Skeleton width="35%" />
        </Box>
      </Stack>
    ))}
  </Stack>
);

RowsSkeleton.propTypes = { rows: PropTypes.number, label: PropTypes.string };

export default RowsSkeleton;

"use client";

import { Box, Skeleton } from "@mui/material";

// Card-shaped placeholders in the same columns as CardList, so the page keeps its shape while loading
const CardGridSkeleton = () => (
  <Box
    role="status"
    aria-label="Loading your cards"
    sx={{
      display: "grid",
      gap: 2,
      gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(3, 1fr)", md: "repeat(4, 1fr)" },
    }}
  >
    {Array.from({ length: 4 }, (_, index) => (
      <Box key={index}>
        <Skeleton variant="rounded" sx={{ width: "100%", height: "auto", aspectRatio: "1.586", borderRadius: 2 }} />
        <Skeleton width="80%" sx={{ mt: 1 }} />
        <Skeleton width="50%" />
      </Box>
    ))}
  </Box>
);

export default CardGridSkeleton;

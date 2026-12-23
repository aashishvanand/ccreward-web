"use client";

import Link from "next/link";
import { Box, Container, Typography, Chip, Button } from "@mui/material";
import { categoryPath } from "@/core/utils/slug";
import { REGION_CONFIG } from "@/core/config/regions";

/**
 * Links to every "best cards for <category>" page for the region.
 * region: "IN" | "SG"; categories: category names (route keys) for that region.
 */
const BrowseCategoriesSection = ({ region, categories = [] }) => {
  if (!categories.length) return null;
  const supported = REGION_CONFIG[region] ? region : "IN";
  const code = supported.toLowerCase();
  const countryName = REGION_CONFIG[supported].name;

  return (
    <Box sx={{ py: 8 }}>
      <Container maxWidth="lg">
        <Typography variant="h3" component="h2" align="center" gutterBottom sx={{ mb: 2 }}>
          Top cards by category
        </Typography>
        <Typography align="center" sx={{ color: "text.secondary", mb: 4, maxWidth: 640, mx: "auto" }}>
          See which credit cards in {countryName} earn the most where you spend.
        </Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, justifyContent: "center" }}>
          {categories.map((name) => (
            <Chip
              key={name}
              component={Link}
              href={categoryPath(code, name)}
              clickable
              label={name}
              variant="outlined"
              sx={{ fontWeight: 500, fontSize: "0.95rem", py: 2.25, px: 0.5 }}
            />
          ))}
        </Box>
        <Box sx={{ textAlign: "center", mt: 5 }}>
          <Button component={Link} href={`/${code}/top-cards`} variant="contained" size="large" sx={{ px: 4, py: 1.5 }}>
            Explore top cards in {countryName}
          </Button>
        </Box>
      </Container>
    </Box>
  );
};

export default BrowseCategoriesSection;

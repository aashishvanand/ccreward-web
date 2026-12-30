"use client";

import PropTypes from "prop-types";
import { Box, Typography } from "@mui/material";
import { useAppTheme } from "@/core/providers/ThemeRegistry";
import { useRegion } from "@/core/providers/RegionContext";
import { buildCloudflareImageUrl } from "@/core/utils/cloudflareImages";

const CCREWARD_ICONS = {
  light: {
    dollar: "cceba9aa-3612-4b9c-bb28-b751cf9e3d00", // ccreward_light_dollar.webp
    rupee: "74a7a71f-9603-4843-cbb9-366d30bc8800", // ccreward_light_rupee.webp
  },
  dark: {
    dollar: "9577f34c-20ab-4932-80cb-9306bbc32000", // ccreward_dark_dollar.webp
    rupee: "31538947-9523-4088-85e6-15010a4d7a00", // ccreward_dark_rupee.webp
  },
};

// The coin on the card; other regions get the dollar
const REGION_CURRENCY_MAP = { IN: "rupee", SG: "dollar" };

/** The ccreward mark and name, for the header and footer. component: what the name renders as. */
const BrandLogo = ({ component = "span" }) => {
  const { resolvedMode } = useAppTheme();
  const { region } = useRegion();
  const icons = CCREWARD_ICONS[resolvedMode] ?? CCREWARD_ICONS.light;

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      <Box
        component="img"
        src={buildCloudflareImageUrl(icons[REGION_CURRENCY_MAP[region] ?? "dollar"], "public")}
        alt=""
        width={32}
        height={32}
        sx={{ height: 32, width: "auto", filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.2))" }}
      />
      <Typography variant="h5" component={component} sx={{ color: "text.primary" }}>
        ccreward
      </Typography>
    </Box>
  );
};

BrandLogo.propTypes = { component: PropTypes.elementType };

export default BrandLogo;

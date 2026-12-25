"use client";

import { Box, Container, Typography, Button, useTheme } from "@mui/material";
import Image from "next/image";
import {
  getAppStoreUrl,
  getPlayStoreUrl,
} from "@/core/utils/deviceUtils";
import { buildCloudflareImageUrl } from "@/core/utils/cloudflareImages";

const MobileAppPromotion = ({ isAndroid }) => {
  const theme = useTheme();
  const screenshots = isAndroid
    ? [
        { id: "ce5efd9d-6027-4ab0-6248-05e4d09f3600", alt: "Best Card results ranking cards by points for a transaction" },
        { id: "f2cf43a3-8bad-44b4-58d3-a7bb0383bf00", alt: "Reward calculator form with bank, card and transaction details" },
        { id: "dd338f12-a709-4e82-a8e0-0eff777b2100", alt: "My Cards list showing ten saved cards stacked like a wallet" },
        { id: "801a4c01-01f5-4564-e73b-9a77f46ce500", alt: "Transaction history for a month with the reward earned on each purchase" },
        { id: "3a8dc462-51ce-4367-8292-1e1ae594da00", alt: "Spending goals with progress towards a lounge access target" },
        { id: "46f32a7a-d554-4897-deaa-440d69df4800", alt: "Category breakdown chart of monthly spending" },
        { id: "970ac62d-57cf-4638-4aa6-9a2c351aaa00", alt: "Browse by category screen with the number of cards in each" },
        { id: "2ccc7b3f-acda-4147-25f1-2b5806bce500", alt: "Explore screen with trending cards and a list of banks" },
      ]
    : [
        { id: "66261793-c3fd-4631-5886-12aeb832f200", alt: "Reward calculator with saved cards and bank and card selection" },
        { id: "732a2090-e94b-4897-89fa-804d31a31800", alt: "Transfer partners for bank points, with airline ratio, value and transfer time" },
        { id: "8f508b1f-a5e6-4808-dcc9-be7e12788600", alt: "My Cards list showing ten saved cards stacked like a wallet" },
        { id: "924202b4-200d-4b0e-01bb-77128c8cdb00", alt: "Transactions for a month with the reward earned on each purchase" },
        { id: "a4afaadf-1fda-417c-1a3e-ad1b6e789100", alt: "Best Card results ranking cards by miles for a purchase" },
        { id: "bfd9d1cf-c210-4f24-20cf-bbc8d5e78a00", alt: "Spending heat map showing the busiest days of a month" },
        { id: "9ec2fdcf-af33-4376-4ade-dfdf211f2b00", alt: "Explore screen with trending cards and a list of banks" },
        { id: "c6646a5d-8012-41f2-7536-faecaece9100", alt: "Spending goals with progress towards an airport lounge target" },
      ];

  // Both stores, with the visitor's own store first
  const appStore = { label: "Download on the App Store", href: getAppStoreUrl() };
  const playStore = { label: "Get it on Google Play", href: getPlayStoreUrl() };
  const stores = isAndroid ? [playStore, appStore] : [appStore, playStore];

  return (
    <Box
      sx={{
        py: { xs: 3, sm: 4 },
        bgcolor: "transparent",
        borderRadius: { xs: "16px 16px 0 0", sm: "24px 24px 0 0" },
        position: "relative",
        zIndex: 1,
        mt: -2,
        mb: { xs: 4, sm: 5 },
      }}
    >
      <Container maxWidth="sm">
        <Box
          sx={{
            display: "flex",
            gap: { xs: 3, sm: 4 },
            overflowX: "auto",
            pb: 3,
            mb: { xs: 3, sm: 4 },
            px: { xs: 2, sm: 3 },
            "&::-webkit-scrollbar": { display: "none" },
            scrollSnapType: "x mandatory",
            WebkitOverflowScrolling: "touch", // Fixed kebab-case
            "& > *:not(:last-child)": {
              mr: { xs: 2, sm: 3 },
            },
          }}
        >
          {screenshots.map((screenshot, index) => (
            <Box
              key={index}
              sx={{
                flexShrink: 0,
                width: { xs: "240px", sm: "280px" },
                height: { xs: "480px", sm: "560px" },
                position: "relative",
                scrollSnapAlign: "center",
                borderRadius: { xs: "16px", sm: "24px" },
                overflow: "hidden",
                boxShadow: theme.shadows[4],
                flexBasis: { xs: "240px", sm: "280px" },
                minWidth: { xs: "240px", sm: "280px" },
              }}
            >
              <Image
                src={buildCloudflareImageUrl(screenshot.id, "public")}
                alt={`ccreward app: ${screenshot.alt}`}
                fill
                style={{ objectFit: "cover" }}
                // Below the fold: lazy (next/image default). `priority` here
                // competed with the hero card, the landing page's LCP image.
                unoptimized
              />
            </Box>
          ))}
        </Box>

        <Box
          sx={{
            textAlign: "center",
            px: { xs: 3, sm: 4 },
            mt: { xs: 2, sm: 3 },
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: { xs: 2, sm: 3 },
          }}
        >
          {stores.map((store, i) => (
            <Button
              key={store.label}
              variant={i === 0 ? "contained" : "outlined"}
              size="large"
              href={store.href}
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                height: { xs: 48, sm: 56 },
                width: "100%",
                maxWidth: "280px",
                fontSize: { xs: "1rem", sm: "1.1rem" },
                borderRadius: "28px",
              }}
            >
              {store.label}
            </Button>
          ))}

          <Typography
            variant="body2"
            sx={{
              color: "text.secondary",
              fontSize: { xs: "0.875rem", sm: "1rem" }
            }}>
            Get the full experience in the ccreward app for iPhone and Android.
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default MobileAppPromotion;

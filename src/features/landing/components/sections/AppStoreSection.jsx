"use client";

import { Box, Container, Typography } from "@mui/material";
import Image from "next/image";
import { buildCloudflareImageUrl } from "@/core/utils/cloudflareImages";
import { useAppTheme } from "@/core/providers/ThemeRegistry";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/core/utils/deviceUtils";

const AppStoreSection = ({ isMobile }) => {
  // The App Store badge is a white image; the dark-mode variant is inverted
  const { resolvedMode } = useAppTheme();
  return (
    <Box sx={{ py: 8 }}>
      <Container maxWidth="md">
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
          }}
        >
          <Typography
            variant="h3"
            component="h2"
            sx={{
              mb: 2,
              fontWeight: "bold",
              fontSize: { xs: "2rem", sm: "2.5rem", md: "3rem" },
            }}
          >
            Get ccreward App on Your Device
          </Typography>
          <Typography
            variant="h5"
            component="p"
            sx={{
              maxWidth: "600px",
              mb: 6,
              color: "text.secondary",
            }}
          >
            Download the app to maximize your credit card rewards on the go!
          </Typography>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 3,
              mb: 4,
              width: "100%",
              flexDirection: isMobile ? "column" : "row",
            }}
          >
            <AppStoreButton
              href={APP_STORE_URL}
              imageId={
                resolvedMode === "dark"
                  ? "d6909a96-9073-4189-84ea-54475d93ac00"
                  : "60ca24d3-0052-4177-4da7-ce7fc0d24a00"
              }
              alt="Download on the App Store"
            />
            <AppStoreButton
              href={PLAY_STORE_URL}
              imageId="9a793092-57c3-41e6-15d3-9801d75ae900"
              alt="Get it on Google Play"
            />
          </Box>
        </Box>
      </Container>
    </Box>
  );
};

const BADGE_HEIGHT = 56;
const BADGE_WIDTH = 190;

const AppStoreButton = ({ href, imageId, alt }) => (
  <Box
    component="a"
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    sx={{
      transition: "transform 0.3s ease-in-out",
      "&:hover": {
        transform: "scale(1.05)",
      },
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      width: BADGE_WIDTH,
      height: BADGE_HEIGHT,
    }}
  >
    <Image
      src={buildCloudflareImageUrl(imageId, "public")}
      alt={alt}
      width={BADGE_WIDTH}
      height={BADGE_HEIGHT}
      unoptimized
      style={{
        objectFit: "contain",
        width: BADGE_WIDTH,
        height: BADGE_HEIGHT,
      }}
    />
  </Box>
);

export default AppStoreSection;

"use client";

import { Box, Container, Typography } from "@mui/material";
import StoreBadge from "@/shared/components/ui/StoreBadge";

const AppStoreSection = ({ isMobile }) => {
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
            <StoreBadge store="ios" />
            <StoreBadge store="android" />
          </Box>
        </Box>
      </Container>
    </Box>
  );
};

export default AppStoreSection;

"use client";

import { Box, CircularProgress, Container } from "@mui/material";
import { useAuth } from "@/core/providers/AuthContext";
import Header from "@/shared/components/layout/Header";
import Footer from "@/shared/components/layout/Footer";
import PageHeader from "@/shared/components/layout/PageHeader";
import ConnectedAppsPanel from "./ConnectedAppsPanel";

// Signed-out visitors get the sign-in dialog from AuthContext's RouteGuard
function ConnectedAppsPage() {
  const { user, loading } = useAuth();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <Header />
      <Container component="main" id="main" maxWidth="md" sx={{ mt: 4, mb: 4, flexGrow: 1 }}>
        <PageHeader
          title="Connected apps"
          subtitle="Apps you signed in to with your ccreward account, such as ChatGPT, Claude and our Telegram bot."
        />
        {loading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <CircularProgress aria-label="Loading" />
          </Box>
        ) : (
          user && <ConnectedAppsPanel key={user.uid} />
        )}
      </Container>
      <Footer />
    </Box>
  );
}

export default ConnectedAppsPage;

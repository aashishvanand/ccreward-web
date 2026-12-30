"use client";

import { Box, Container, CircularProgress, Stack } from "@mui/material";
import { m } from "framer-motion";
import { useAuth } from "@/core/providers/AuthContext";
import Header from "@/shared/components/layout/Header";
import Footer from "@/shared/components/layout/Footer";
import PageHeader from "@/shared/components/layout/PageHeader";
import McpMarketing from "./McpMarketing";
import McpDashboard from "./McpDashboard";
import GetAppContent from "@/shared/components/layout/GetAppContent";
import { usePhone } from "@/core/hooks/usePhone";

const pageVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 260, damping: 20 },
  },
};

function McpPage() {
  const { user, isAuthenticated, loading } = useAuth();
  const phone = usePhone();

  return (
    <m.div variants={pageVariants} initial="hidden" animate="visible">
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          minHeight: "100vh",
          bgcolor: "transparent",
        }}
      >
        <Header />
        {/* The heading renders even while auth loads (always the case on the server),
            so crawlers don't see an empty page and report a soft 404. */}
        <Container component="main" id="main" maxWidth="md" sx={{ mt: 4, mb: 4, flexGrow: 1 }}>
          <Stack spacing={4}>
            <PageHeader
              title="MCP Access"
              subtitle="Bring ccreward into Claude Code and other MCP clients — calculate rewards, compare cards, and look up MCC codes right from your workflow."
            />
            {loading ? (
              <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
                <CircularProgress aria-label="Loading" />
              </Box>
            ) : isAuthenticated() && user ? (
              phone ? <GetAppContent headingLevel="h2" /> : <McpDashboard key={user.uid} />
            ) : (
              <McpMarketing />
            )}
          </Stack>
        </Container>
        <Footer />
      </Box>
    </m.div>
  );
}

export default McpPage;

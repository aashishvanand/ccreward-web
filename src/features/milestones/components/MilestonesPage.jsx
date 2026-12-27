"use client";

import { Box, CircularProgress, Container } from "@mui/material";
import { useAuth } from "@/core/providers/AuthContext";
import { useRegion } from "@/core/providers/RegionContext";
import Header from "@/shared/components/layout/Header";
import Footer from "@/shared/components/layout/Footer";
import PageHeader from "@/shared/components/layout/PageHeader";
import MilestonesTable from "./MilestonesTable";

// Signed-out visitors get the sign-in dialog from AuthContext's RouteGuard
function MilestonesPage() {
  const { user, loading } = useAuth();
  const { region } = useRegion();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <Header />
      <Container component="main" id="main" maxWidth="lg" sx={{ mt: 4, mb: 4, flexGrow: 1 }}>
        <PageHeader
          title="Milestones"
          subtitle="The spend targets on every card you've saved. These are targets only: to see how close you are, use the ccreward app, which tracks your saved purchases."
        />
        {loading || (user && !region) ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <CircularProgress aria-label="Loading" />
          </Box>
        ) : (
          // Another account or country starts over with its own cards
          user && <MilestonesTable key={`${user.uid}|${region}`} uid={user.uid} region={region} />
        )}
      </Container>
      <Footer />
    </Box>
  );
}

export default MilestonesPage;

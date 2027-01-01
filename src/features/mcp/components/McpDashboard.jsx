"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { Stack, Alert, Paper, Typography, CircularProgress, Box, Link as MuiLink } from "@mui/material";
import Link from "@/shared/components/NextLink";
import { getMcpCredentialsStatus } from "@/core/services/mcpApi";
import CredentialPanel from "./CredentialPanel";
import UsagePanel from "./UsagePanel";
import BuyCreditsPanel from "./BuyCreditsPanel";
import SetupInstructions from "./SetupInstructions";

function McpDashboard() {
  const [status, setStatus] = useState(null);
  const [statusError, setStatusError] = useState(null);

  const refreshStatus = useCallback(async () => {
    setStatusError(null);
    try {
      const data = await getMcpCredentialsStatus();
      setStatus(data);
    } catch (err) {
      setStatusError(err.message);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  return (
    <Stack spacing={4}>
      {/* Before the first load the panel shows the error itself, in place of its spinner */}
      {statusError && status && <Alert severity="error">{statusError}</Alert>}

      <CredentialPanel status={status} statusError={statusError} onRefreshStatus={refreshStatus} />

      <Typography variant="body2" color="text.secondary">
        Signed in from ChatGPT, Claude or another app? See or disconnect it under{" "}
        <MuiLink component={Link} href="/connected-apps">Connected apps</MuiLink>.
      </Typography>

      {status && <UsagePanel status={status} />}

      <Suspense
        fallback={
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress />
          </Box>
        }
      >
        <BuyCreditsPanel
          status={status}
          onCreditsUpdated={refreshStatus}
        />
      </Suspense>

      {/* Shown even without an API key: OAuth sign-in doesn't need one */}
      <Paper elevation={0} variant="outlined" sx={{ p: { xs: 3, sm: 4 }, borderRadius: 2 }}>
        <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, mb: 2 }}>
          Setup instructions
        </Typography>
        <SetupInstructions />
      </Paper>
    </Stack>
  );
}

export default McpDashboard;

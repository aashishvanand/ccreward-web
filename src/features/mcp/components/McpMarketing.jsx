"use client";

import { Paper, Box, Typography, Stack, Chip } from "@mui/material";
import {
  Terminal as TerminalIcon,
  Bolt as BoltIcon,
  CreditCard as CreditCardIcon,
  Search as SearchIcon,
} from "@mui/icons-material";
import { useAuth } from "@/core/providers/AuthContext";
import SignInButtons from "@/shared/components/auth/SignInButtons";
import CodeBlock from "./CodeBlock";
import { MCP_URL, ONE_LINER } from "../agentSetup";

const EXAMPLE_CONFIG = `{
  "mcpServers": {
    "ccreward": {
      "url": "${MCP_URL}"
    }
  }
}`;

const FEATURES = [
  { icon: BoltIcon, label: "Calculate rewards for any purchase, mid-conversation" },
  { icon: CreditCardIcon, label: "Find the Best Card for a spend" },
  { icon: SearchIcon, label: "Look up merchant category codes (MCC) on the fly" },
];

function McpMarketing() {
  const { signInWithGoogle, signInWithApple } = useAuth();

  return (
    <Stack spacing={4}>
      <Paper elevation={2} sx={{ p: { xs: 3, sm: 4 }, borderRadius: 2 }}>
        <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
          <TerminalIcon color="primary" sx={{ fontSize: 32 }} />
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            Use ccreward in your AI workflow
          </Typography>
        </Stack>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
          ccreward speaks MCP (Model Context Protocol), so you can ask Claude Code, Claude
          Desktop, or any other MCP client to calculate rewards, compare cards, and look up
          merchant category codes — without leaving your terminal or editor.
        </Typography>
        <Stack spacing={1.5} sx={{ mb: 3 }}>
          {FEATURES.map(({ icon: Icon, label }) => (
            <Stack direction="row" spacing={1.5} alignItems="center" key={label}>
              <Icon fontSize="small" color="action" />
              <Typography variant="body2">{label}</Typography>
            </Stack>
          ))}
        </Stack>
        {/* No typed limits: the daily numbers come from ccreward-api (FEATURE_LIMITS.mcpCalls)
            and show on the dashboard after sign-in. The 1-year credit expiry mirrors
            grantCredits in ccreward-api src/routes/webhook.ts. */}
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Every signed-in account gets free tool calls each day, and more with ccreward Premium,
          shared across all your AI apps. After that, calls use credits, which you can buy in
          packs once you sign in. Credits last a year.
        </Typography>
        <Chip label="Sign in to connect your MCP client" size="small" sx={{ mb: 2 }} />
        <SignInButtons
          onGoogleSignIn={signInWithGoogle}
          onAppleSignIn={signInWithApple}
          direction="row"
          fullWidth={false}
          size="medium"
        />
      </Paper>

      <Paper elevation={0} variant="outlined" sx={{ p: { xs: 3, sm: 4 }, borderRadius: 2 }}>
        <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, mb: 1.5 }}>
          Install with one sentence
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Paste this into Claude Code, Cursor, or any agent that can read web pages. It
          connects ccreward and asks you to sign in with your ccreward account in the
          browser:
        </Typography>
        <CodeBlock code={ONE_LINER} language="text" />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 3, mb: 2 }}>
          Or add the server yourself. Clients that support MCP sign-in need only the URL:
        </Typography>
        <CodeBlock code={EXAMPLE_CONFIG} language="json" />
      </Paper>
    </Stack>
  );
}

export default McpMarketing;

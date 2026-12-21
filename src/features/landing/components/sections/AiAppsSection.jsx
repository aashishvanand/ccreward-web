"use client";

import { Box, Container, Typography, Button, IconButton, Tooltip } from "@mui/material";
import ChatBubbleRoundedIcon from "@mui/icons-material/ChatBubbleRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import Link from "next/link";
import { AgentLogo } from "@/features/mcp/components/AgentLogos";

// AI apps with a published ccreward listing, shown as icon buttons. Add an app here once its
// listing is live (logo: a key in AgentLogos). Every other MCP client is set up on /mcp.
const AI_APPS = [
  {
    name: "ChatGPT",
    logo: "chatgpt",
    href: "https://chatgpt.com/plugins/plugin_asdk_app_6af6b034bfdc819184116484ed9613a8",
  },
  {
    name: "Claude",
    logo: "claude",
    href: "https://claude.ai/customize/plugins/id/e3345045-932e-4240-884f-df3da8307b40@anthropic-plugin-directory",
  },
];

const AiAppsSection = () => {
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
          {/* A chat bubble with an AI sparkle, on the heading's gradient */}
          <Box
            aria-hidden
            sx={{
              position: "relative",
              width: 72,
              height: 72,
              borderRadius: "22px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              mb: 3,
              color: "common.white",
              transform: "rotate(-6deg)",
              "&": (theme) => ({
                backgroundImage: `linear-gradient(135deg, ${theme.vars.palette.success.main} 0%, ${theme.vars.palette.primary.main} 100%)`,
                boxShadow: `0 12px 28px rgba(${theme.vars.palette.primary.mainChannel} / 0.35)`,
              }),
            }}
          >
            <ChatBubbleRoundedIcon sx={{ fontSize: 42, transform: "rotate(6deg)" }} />
            <AutoAwesomeRoundedIcon
              sx={{
                position: "absolute",
                fontSize: 20,
                color: "primary.main",
                // Centred on the bubble's body, which sits above its tail
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -62%) rotate(6deg)",
              }}
            />
          </Box>

          <Typography
            variant="h3"
            sx={{
              mb: 2,
              fontWeight: "bold",
              fontSize: { xs: "1.75rem", sm: "2.5rem" },
              "&": (theme) => ({
                backgroundImage: `linear-gradient(90deg, ${theme.vars.palette.success.main} 0%, ${theme.vars.palette.primary.main} 100%)`,
                ...theme.applyStyles("dark", {
                  backgroundImage: `linear-gradient(90deg, ${theme.vars.palette.success.light} 0%, ${theme.vars.palette.primary.light} 100%)`,
                }),
              }),
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            Use ccreward in your AI assistant
          </Typography>

          <Typography
            variant="h6"
            sx={{
              mb: 3,
              fontWeight: 500,
              color: "text.primary",
            }}
          >
            Ask which card to use, right in your chat.
          </Typography>

          <Typography
            variant="body1"
            sx={{
              maxWidth: "700px",
              mb: 4,
              color: "text.secondary",
              lineHeight: 1.7,
              fontSize: "1.1rem",
            }}
          >
            Connect ccreward to your AI app to calculate rewards for a purchase, compare
            cards for a spend and look up merchant category codes (MCC), using the same
            data as our web and mobile apps. Sign in with your ccreward account to use your
            saved cards.
          </Typography>

          <Box sx={{ display: "flex", gap: 2, justifyContent: "center", flexWrap: "wrap" }}>
            {AI_APPS.map((app) => (
              <Tooltip key={app.name} title={`Add ccreward to ${app.name}`} arrow>
                <IconButton
                  href={app.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Add ccreward to ${app.name} (opens in a new tab)`}
                  sx={{
                    width: 72,
                    height: 72,
                    bgcolor: "background.default",
                    color: "text.primary",
                    border: 1,
                    borderColor: "divider",
                    boxShadow: (theme) => `0 8px 20px rgba(${theme.vars.palette.primary.mainChannel} / 0.15)`,
                    transition: "transform 0.2s, box-shadow 0.2s",
                    "&:hover": {
                      bgcolor: "background.default",
                      transform: "translateY(-2px)",
                      boxShadow: (theme) => `0 12px 24px rgba(${theme.vars.palette.primary.mainChannel} / 0.3)`,
                    },
                  }}
                >
                  <AgentLogo logo={app.logo} sx={{ fontSize: 36 }} />
                </IconButton>
              </Tooltip>
            ))}
          </Box>

          <Button
            component={Link}
            variant="text"
            href="/mcp"
            sx={{ mt: 3, textTransform: "none" }}
          >
            Using another AI app? Set it up here
          </Button>
        </Box>
      </Container>
    </Box>
  );
};

export default AiAppsSection;

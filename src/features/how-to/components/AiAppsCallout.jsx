import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import { DOCS_URL } from "../../mcp/agentSetup";

/**
 * "Use ccreward in ChatGPT / Claude" box under the how-to guides. Setup steps live on
 * developer.ccreward.app (one page per app); the account page (/mcp) has keys and credits.
 */
const AiAppsCallout = () => (
  <Paper
    component="section"
    aria-labelledby="ai-apps-heading"
    variant="outlined"
    sx={{ mt: 4, p: { xs: 2, sm: 3 }, borderRadius: 2 }}
  >
    <Typography id="ai-apps-heading" variant="h6" component="h2" sx={{ fontWeight: "bold", mb: 1 }}>
      Use ccreward in ChatGPT, Claude and other AI apps
    </Typography>
    <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
      Ask your AI assistant how many points, miles or cashback you earn, and it gets the answer from ccreward. Works with
      ChatGPT, Claude, Cursor, VS Code and other apps that support MCP.
    </Typography>
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
      <Button variant="contained" href={DOCS_URL} target="_blank" rel="noopener">
        Setup guides
      </Button>
      <Button variant="outlined" href="/mcp">
        Your API key and credits
      </Button>
    </Stack>
    <Box sx={{ mt: 1.5 }}>
      <Typography variant="caption" sx={{ color: "text.secondary" }}>
        Every ccreward account gets free calls each day. Your daily number is on the API key page.
      </Typography>
    </Box>
  </Paper>
);

export default AiAppsCallout;

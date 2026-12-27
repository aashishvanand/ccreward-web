"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Paper,
  Typography,
  Stack,
  Alert,
  Button,
  CircularProgress,
  List,
  ListItem,
  ListItemText,
  Link as MuiLink,
} from "@mui/material";
import { Telegram as TelegramIcon } from "@mui/icons-material";
import Link from "@/shared/components/NextLink";
import { listMcpOAuthGrants } from "@/core/services/mcpApi";
import { useAuth } from "@/core/providers/AuthContext";
import { onAppDisconnected } from "@/core/utils/events";
import { TELEGRAM_BOT_LOGIN_URL, isTelegramBotGrant } from "@/core/utils/telegramBot";
import DisconnectAppDialog from "@/shared/components/connectedApps/DisconnectAppDialog";

const BOT_CHECK_MS = 10 * 60 * 1000;

function formatDate(iso) {
  return iso ? new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" }) : null;
}

/**
 * OAuth clients the user approved on api.ccreward.app/authorize, with a Disconnect button.
 * Client names are picked by whoever registered the client, so the redirect host is shown too.
 */
function ConnectedAppsPanel() {
  const { user } = useAuth();
  const [grants, setGrants] = useState(null); // null while loading
  const [cursor, setCursor] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [confirm, setConfirm] = useState(null); // grant to disconnect

  // Connecting the bot finishes in Telegram, so check again when they come back. Not just once: a new
  // connection can take about a minute to be listed. Stops when it is, or after a while.
  const checkBotUntil = useRef(0);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await listMcpOAuthGrants();
      setUnavailable(Boolean(data.unavailable));
      setGrants(data.grants || []);
      setCursor(data.cursor || null);
      if (data.grants?.some(isTelegramBotGrant)) checkBotUntil.current = 0;
    } catch (err) {
      setError(err.message || "Failed to load connected apps.");
      setGrants([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const loadMore = async () => {
    setLoadingMore(true);
    setError(null);
    try {
      const data = await listMcpOAuthGrants(cursor);
      setGrants((prev) => [...prev, ...(data.grants || [])]);
      setCursor(data.cursor || null);
    } catch (err) {
      setError(err.message || "Failed to load connected apps.");
    } finally {
      setLoadingMore(false);
    }
  };

  // Disconnected here or from the account menu
  useEffect(
    () =>
      onAppDisconnected((grantId) => {
        setGrants((prev) => prev && prev.filter((g) => g.id !== grantId));
      }),
    []
  );

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() < checkBotUntil.current) load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  // OAuth isn't configured on this API deploy, so there's nothing to manage
  if (unavailable) return <Alert severity="info">Connected apps aren&apos;t available right now.</Alert>;

  // Only once every app is listed, or it might be on a later page
  const offerTelegramBot = grants && !error && !cursor && !grants.some(isTelegramBotGrant);

  const appName = (g) => (isTelegramBotGrant(g) && "Telegram bot") || g.clientName || g.redirectHosts?.[0] || "Unnamed app";

  return (
    <Paper elevation={2} sx={{ p: { xs: 3, sm: 4 }, borderRadius: 2 }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        AI apps share your MCP credits with your API key. The Telegram bot uses your
        account&apos;s daily allowance instead. Disconnecting an app doesn&apos;t change your API key, and
        regenerating the key doesn&apos;t disconnect apps. Deleting your account ends
        both.
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {grants === null ? (
        <Stack alignItems="center" sx={{ py: 2 }}>
          <CircularProgress size={24} />
        </Stack>
      ) : grants.length === 0 ? (
        !error && (
          <Typography variant="body2" color="text.secondary">
            No apps connected yet. To connect ChatGPT, Claude or another AI app, follow the{" "}
            <MuiLink component={Link} href="/mcp">MCP setup steps</MuiLink>.
          </Typography>
        )
      ) : (
        <List disablePadding>
          {grants.map((g, i) => {
            const hosts = g.redirectHosts?.length ? g.redirectHosts.join(", ") : null;
            const connected = formatDate(g.createdAt);
            const expires = formatDate(g.expiresAt);
            // lastUsedAt is recorded at most once an hour per app. An older API leaves the
            // field out (undefined) and the Telegram bot's use isn't recorded, so show nothing
            // then; null means not used yet.
            const lastUsed =
              g.lastUsedAt === undefined || isTelegramBotGrant(g)
                ? null
                : g.lastUsedAt
                  ? `Last used ${formatDate(g.lastUsedAt)}`
                  : "Not used yet";
            return (
              <ListItem
                key={g.id}
                divider={i < grants.length - 1}
                disableGutters
                sx={{ gap: 2, flexWrap: { xs: "wrap", sm: "nowrap" } }}
              >
                <ListItemText
                  primary={appName(g)}
                  slotProps={{ primary: { sx: { fontWeight: 600 } } }}
                  secondary={[
                    hosts && `Returns to ${hosts}`,
                    connected && `Connected ${connected}`,
                    lastUsed,
                    expires && `Expires ${expires} unless used`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
                <Button
                  variant="outlined"
                  color="error"
                  size="small"
                  onClick={() => setConfirm(g)}
                  sx={{ flexShrink: 0 }}
                  aria-label={`Disconnect ${appName(g)}`}
                >
                  Disconnect
                </Button>
              </ListItem>
            );
          })}
        </List>
      )}

      {offerTelegramBot && (
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={2}
          sx={{
            mt: 2,
            pt: 2,
            borderTop: 1,
            borderColor: "divider",
            alignItems: { xs: "flex-start", sm: "center" },
            justifyContent: "space-between",
          }}
        >
          <div>
            <Typography sx={{ fontWeight: 600 }}>Telegram bot</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
              Calculate rewards and find your best card in Telegram.{" "}
              {user?.email
                ? `Sign in there with ${user.email} to use this account.`
                : "You sign in to ccreward there."}
            </Typography>
          </div>
          <Button
            variant="outlined"
            size="small"
            startIcon={<TelegramIcon />}
            href={TELEGRAM_BOT_LOGIN_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              checkBotUntil.current = Date.now() + BOT_CHECK_MS;
            }}
            aria-label="Connect Telegram bot"
            sx={{ flexShrink: 0 }}
          >
            Connect
          </Button>
        </Stack>
      )}

      {cursor && (
        <Button onClick={loadMore} disabled={loadingMore} sx={{ mt: 1 }}>
          {loadingMore ? <CircularProgress size={18} /> : "Show more"}
        </Button>
      )}

      {confirm && (
        <DisconnectAppDialog name={appName(confirm)} grants={[confirm]} onClose={() => setConfirm(null)} />
      )}
    </Paper>
  );
}

export default ConnectedAppsPanel;

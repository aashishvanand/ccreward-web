'use client';

import { Alert, AlertTitle, Box, Button, Stack } from '@mui/material';
import useUsageLimit from '@/core/hooks/useUsageLimit';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/core/utils/deviceUtils';

/**
 * Shown when a feature's daily free limit is used up (Figma: Calculator / Limit / Reached).
 * Gives the exact reset time from the server, points to the ccreward app, names Premium
 * (bought in the app, never on web) when the server says this account can upgrade, and
 * can always be dismissed. Never shows the server's own error text.
 */
const LimitReachedCard = ({ feature, open, onDismiss, sx }) => {
  const { limit, resetText, canUpgrade, unitName } = useUsageLimit(feature);
  if (!open) return null;

  const usedLine = limit !== null
    ? `You've used today's ${limit} free ${unitName}.`
    : `You've used today's free ${unitName}.`;

  return (
    <Alert
      severity="warning"
      role="status"
      onClose={onDismiss}
      sx={{ borderRadius: 2, alignItems: 'flex-start', ...sx }}
    >
      <AlertTitle sx={{ fontWeight: 600 }}>Daily limit reached</AlertTitle>
      <Box component="p" sx={{ m: 0 }}>
        {usedLine}
        {resetText ? ` They reset at ${resetText}.` : ''}
      </Box>
      <Box component="p" sx={{ mt: 0.5, mb: 1.5 }}>
        {canUpgrade
          ? 'Get more in the ccreward app, where Premium has higher daily limits.'
          : 'You can keep going in the ccreward app.'}
      </Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <Button size="small" variant="contained" href={APP_STORE_URL} target="_blank" rel="noopener noreferrer">
          App Store
        </Button>
        <Button size="small" variant="outlined" href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer">
          Google Play
        </Button>
        <Button size="small" color="inherit" onClick={onDismiss}>
          Dismiss
        </Button>
      </Stack>
    </Alert>
  );
};

export default LimitReachedCard;

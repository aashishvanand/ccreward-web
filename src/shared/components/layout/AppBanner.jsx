'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Box, Button, IconButton, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/core/utils/deviceUtils';
import { safeSetItem } from '@/core/utils/storage';
import { CLOSED_KEY } from './appBannerScript';

/**
 * "Get the app" on phones and tablets (Figma: App / Banner). It is in the server's HTML but hidden;
 * APP_BANNER_SCRIPT, run before the first paint, sets data-app-banner on <html> to show it, so the
 * page never jumps. Once closed, it stays closed in that browser. Left out for crawlers, and for
 * Safari on iPhone, which shows Apple's own banner (metadata.itunes in layout.jsx).
 */
const AppBanner = () => {
  const pathname = usePathname() || '';
  const [storeUrl, setStoreUrl] = useState(PLAY_STORE_URL);

  useEffect(() => {
    if (document.documentElement.getAttribute('data-app-banner') === 'ios') setStoreUrl(APP_STORE_URL);
  }, []);

  // That page is opened from the app's own email and sends people back to the app
  if (pathname.startsWith('/verify-email')) return null;

  const close = () => {
    document.documentElement.removeAttribute('data-app-banner');
    if (safeSetItem(CLOSED_KEY, '1')) return;
    // Not saved for good, so at least keep it closed in this tab
    try { sessionStorage.setItem(CLOSED_KEY, '1'); } catch { /* storage blocked */ }
  };

  return (
    <Box
      component="aside"
      aria-label="Get the ccreward app"
      sx={{
        display: 'none',
        'html[data-app-banner] &': { display: 'flex' },
        alignItems: 'center',
        gap: 1.5,
        px: 2,
        py: 1.5,
        bgcolor: (theme) => `rgba(${theme.vars.palette.info.mainChannel} / 0.1)`,
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Box component="img" src="/android-chrome-192x192.png" alt="" width={32} height={32} sx={{ flexShrink: 0, borderRadius: 1 }} />
      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>ccreward is better in the app</Typography>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
          Calculator, Best Card and your cards, synced with your account.
        </Typography>
      </Box>
      <Button
        variant="contained"
        size="small"
        href={storeUrl}
        target="_blank"
        rel="noopener noreferrer"
        sx={{ flexShrink: 0 }}
      >
        Get the app
      </Button>
      <IconButton size="small" onClick={close} aria-label="Close app banner">
        <CloseIcon fontSize="small" />
      </IconButton>
    </Box>
  );
};

export default AppBanner;

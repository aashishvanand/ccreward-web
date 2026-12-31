'use client';

import { useState, useEffect, useRef } from 'react';
import { Paper, Button, Box, Typography, Link as MuiLink } from '@mui/material';
import { getAnalyticsConsent, onAnalyticsConsentChange, setAnalyticsConsent } from '@/core/services/consent';
import NextLink from '@/shared/components/NextLink';

/**
 * The analytics choice notice (opt-in model). Shown only while the choice is
 * undecided; Accept stores 'granted' and starts Google Analytics, Firebase Performance and
 * Microsoft Clarity, Decline stores 'denied' and they stay off — see core/services/consent.js.
 * The footer's "Analytics choices" link clears the stored value so this
 * notice reappears.
 *
 * While it's shown, --consent-banner-space on <html> is the room it takes at the bottom of the
 * screen, for fixed buttons and messages that have to stay clear of it.
 */
function ConsentBanner() {
  const [visible, setVisible] = useState(false);
  const bannerRef = useRef(null);

  useEffect(() => {
    // Client-only reveal: the choice lives in localStorage, so nothing to
    // show during SSR or once a choice (either way) is stored.
    const update = () => setVisible(getAnalyticsConsent() === null);
    update();
    // Also follows a choice made in another tab
    return onAnalyticsConsentChange(update);
  }, []);

  useEffect(() => {
    const banner = bannerRef.current;
    if (!visible || !banner) return undefined;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      const offset = parseFloat(getComputedStyle(banner).bottom) || 0;
      root.style.setProperty('--consent-banner-space', `${banner.offsetHeight + offset}px`);
    });
    observer.observe(banner);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--consent-banner-space');
    };
  }, [visible]);

  if (!visible) return null;

  const decide = (value) => {
    setAnalyticsConsent(value);
    setVisible(false);
  };

  return (
    <Paper
      ref={bannerRef}
      elevation={6}
      role="region"
      aria-label="Analytics choice"
      sx={{
        position: 'fixed',
        bottom: { xs: 12, sm: 16 },
        left: { xs: 12, sm: 16 },
        right: { xs: 12, sm: 16 },
        mx: 'auto',
        maxWidth: 620,
        p: 2,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 1.5,
        // Under dialogs, or it hides their buttons on a phone
        zIndex: (theme) => theme.zIndex.modal - 1,
        borderRadius: 3,
      }}
    >
      <Typography variant="body2" sx={{ flex: '1 1 300px', minWidth: 0 }}>
        May we use analytics (Google Analytics, Firebase Performance and Microsoft Clarity) to
        understand how the site is used? They stay off unless you accept, and you can change your
        choice later from the footer.{' '}
        <MuiLink component={NextLink} href="/privacy">Privacy&nbsp;policy</MuiLink>
      </Typography>
      <Box sx={{ display: 'flex', gap: 1, flexShrink: 0 }}>
        <Button size="small" color="inherit" onClick={() => decide('denied')}>
          Decline
        </Button>
        <Button size="small" variant="contained" onClick={() => decide('granted')}>
          Accept
        </Button>
      </Box>
    </Paper>
  );
}

export default ConsentBanner;

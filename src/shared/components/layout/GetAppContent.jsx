'use client';

import PropTypes from 'prop-types';
import { Link as MuiLink, Stack, Typography } from '@mui/material';
import Link from '@/shared/components/NextLink';
import StoreBadge from '@/shared/components/ui/StoreBadge';
import { useAnalytics } from '@/core/hooks/useAnalytics';
import { usePhone } from '@/core/hooks/usePhone';

/** What phones see in place of a tool (Figma: App / Launch / Mobile visitor). Both stores, their own first. */
const GetAppContent = ({ headingLevel = 'h1' }) => {
  const { trackEvent } = useAnalytics();
  const stores = usePhone() === 'android' ? ['android', 'ios'] : ['ios', 'android'];

  return (
    <Stack spacing={3} sx={{ maxWidth: 440 }}>
      <Typography variant="h3" component={headingLevel} sx={{ fontSize: 30, lineHeight: '38px' }}>
        Get the ccreward app
      </Typography>
      <Typography sx={{ color: 'text.secondary' }}>
        ccreward on the web is built for larger screens. On your phone, the app has the calculator,
        Best Card and your saved cards, and it syncs with your web account.
      </Typography>
      {stores.map((store) => (
        <StoreBadge
          key={store}
          store={store}
          align="left"
          onClick={() => trackEvent('app_store_click', { store, source: 'phone_app_page' })}
        />
      ))}
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
        Already use ccreward on a computer? Sign in to the app with the same Google or Apple account.
      </Typography>
      {/* Figma also lists "Verify your email", but without the emailed code that page can only show an error */}
      <Stack component="nav" aria-label="Legal" direction="row" spacing={2}>
        <MuiLink component={Link} href="/privacy" variant="caption">Privacy</MuiLink>
        <MuiLink component={Link} href="/terms" variant="caption">Terms</MuiLink>
        <MuiLink component={Link} href="/accessibility" variant="caption">Accessibility</MuiLink>
      </Stack>
    </Stack>
  );
};

GetAppContent.propTypes = {
  headingLevel: PropTypes.oneOf(['h1', 'h2']),
};

export default GetAppContent;

'use client';

import PropTypes from 'prop-types';
import { Box, Container } from '@mui/material';
import { usePhone } from '@/core/hooks/usePhone';
import { MinimalHeader } from './Header';
import GetAppContent from './GetAppContent';

/**
 * Around a tool page: phones get the "Get the app" page instead of the tool; everyone else, and
 * crawlers, get the tool. Public pages aren't wrapped: they stay readable with the app banner.
 * Nor are Spend Simulator, which the apps don't have, and Connected apps, so access can be removed
 * from any device.
 * The server can't tell, so it sends the tool, and CSS keeps it off a phone's screen until React
 * has replaced it.
 */
const PhoneAppGate = ({ children }) => {
  const phone = usePhone();

  if (!phone) {
    return <Box sx={{ 'html[data-phone] &': { visibility: 'hidden' } }}>{children}</Box>;
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <MinimalHeader showRegion />
      <Container component="main" id="main" sx={{ px: 2.5, py: 5 }}>
        <GetAppContent />
      </Container>
    </Box>
  );
};

PhoneAppGate.propTypes = {
  children: PropTypes.node.isRequired,
};

export default PhoneAppGate;

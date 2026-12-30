'use client';

import PropTypes from 'prop-types';
import { Box } from '@mui/material';
import Image from 'next/image';
import { useAppTheme } from '@/core/providers/ThemeRegistry';
import { buildCloudflareImageUrl } from '@/core/utils/cloudflareImages';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/core/utils/deviceUtils';

const WIDTH = 190;
const HEIGHT = 56;

const STORES = {
  ios: {
    href: APP_STORE_URL,
    alt: 'Download on the App Store',
    // The App Store badge is a white image; the dark-mode variant is inverted
    light: '60ca24d3-0052-4177-4da7-ce7fc0d24a00',
    dark: 'd6909a96-9073-4189-84ea-54475d93ac00',
  },
  android: {
    href: PLAY_STORE_URL,
    alt: 'Get it on Google Play',
    light: '9a793092-57c3-41e6-15d3-9801d75ae900',
    dark: '9a793092-57c3-41e6-15d3-9801d75ae900',
  },
};

/** Official store badge linking to the app. align: where the badge sits in its box, 'center' or 'left'. */
const StoreBadge = ({ store, align = 'center', onClick }) => {
  const { resolvedMode } = useAppTheme();
  const { href, alt, light, dark } = STORES[store];

  return (
    <Box
      component="a"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      sx={{
        display: 'block',
        width: WIDTH,
        height: HEIGHT,
        transition: 'transform 0.3s ease-in-out',
        '&:hover': { transform: 'scale(1.05)' },
      }}
    >
      <Image
        src={buildCloudflareImageUrl(resolvedMode === 'dark' ? dark : light, 'public')}
        alt={alt}
        width={WIDTH}
        height={HEIGHT}
        unoptimized
        style={{ objectFit: 'contain', objectPosition: align, width: WIDTH, height: HEIGHT }}
      />
    </Box>
  );
};

StoreBadge.propTypes = {
  store: PropTypes.oneOf(['ios', 'android']).isRequired,
  align: PropTypes.oneOf(['center', 'left']),
  onClick: PropTypes.func,
};

export default StoreBadge;

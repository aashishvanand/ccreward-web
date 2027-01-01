'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Alert } from '@mui/material';

const subscribe = (callback) => {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
};

/** Says so while the browser has no connection (Figma: States / Offline). Closing it lasts until the next drop. */
const OfflineNotice = () => {
  const isOnline = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (isOnline) setClosed(false);
  }, [isOnline]);

  if (isOnline || closed) return null;

  return (
    // A bar above the page, not a floating message: those already have the corners to themselves
    <Alert
      severity="warning"
      role="status"
      onClose={() => setClosed(true)}
      sx={{ position: 'sticky', top: 0, borderRadius: 0, zIndex: (theme) => theme.zIndex.appBar + 1 }}
    >
      You&apos;re offline. What&apos;s on screen stays here, but new results need a connection.
    </Alert>
  );
};

export default OfflineNotice;

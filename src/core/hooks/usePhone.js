'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * 'ios' or 'android' on a phone, otherwise null (tablets, computers, crawlers, and the server).
 * Set on <html> before the first paint by APP_BANNER_SCRIPT, so CSS can use it too.
 */
export const usePhone = () => useSyncExternalStore(
  subscribe,
  () => document.documentElement.getAttribute('data-phone'),
  () => null,
);

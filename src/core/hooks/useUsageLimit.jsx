'use client';

import { useEffect, useSyncExternalStore } from 'react';
import {
  subscribe,
  remainingUsage,
  dailyLimit,
  resetTime,
  upgradeAvailable,
  getFeatureMeta,
} from '@/core/services/usageLimitService';
import { refreshServerLimits, clearServerLimitsCache } from '@/core/services/api';
import { useRegion } from '@/core/providers/RegionContext';
import { useAuth } from '@/core/providers/AuthContext';
import { formatResetTime } from '@/core/utils/resetTime';

// The account whose limits were last fetched, so a new sign-in fetches its own
let limitsFetchedFor = null;

/**
 * React hook for usage limit display on a specific feature.
 *
 * Limits, uses left and the reset time come from the server (see usageLimitService); usage is
 * updated on every 2xx response and set to used-up on 429 FEATURE_LIMIT_EXCEEDED.
 * limit and remaining are null until the server has sent a limit.
 *
 * @param {string} feature - One of RateLimitedFeature values ('calculator', 'bestCard', 'transfers')
 * @returns {object} { remaining, limit, canUse, resetAt, resetText, canUpgrade, limitMessage, featureDisplayName, unitName }
 */
export default function useUsageLimit(feature) {
  const { user } = useAuth();
  const { isInitialized: regionReady } = useRegion();
  const meta = getFeatureMeta(feature);

  // Fetch this account's limits once per sign-in, once the region is known (every API
  // call needs it)
  useEffect(() => {
    if (!user?.uid) {
      // Signed out: sign-out clears the stored limits, so the next sign-in fetches again,
      // and a fetch still in flight for the old account is dropped
      if (limitsFetchedFor !== null) clearServerLimitsCache();
      limitsFetchedFor = null;
      return;
    }
    if (!regionReady) return;
    const force = limitsFetchedFor !== user.uid;
    limitsFetchedFor = user.uid;
    refreshServerLimits({ force });
  }, [user?.uid, regionReady]);

  const remaining = useSyncExternalStore(subscribe, () => remainingUsage(feature), () => null);
  const limit = useSyncExternalStore(subscribe, () => dailyLimit(feature), () => null);
  const resetAt = useSyncExternalStore(subscribe, () => resetTime(feature), () => null);
  const canUpgrade = useSyncExternalStore(subscribe, upgradeAvailable, () => false);

  const canUse = remaining !== 0;
  const resetText = formatResetTime(resetAt);
  const limitMessage = `You've used today's ${limit !== null ? `${limit} ` : ''}free ${meta.unitName}.`
    + (resetText ? ` They reset at ${resetText}.` : '')
    + ' Get the ccreward app or Premium for more.';

  return {
    remaining,
    limit,
    canUse,
    resetAt,
    resetText,
    canUpgrade,
    limitMessage,
    featureDisplayName: meta.displayName,
    unitName: meta.unitName,
  };
}

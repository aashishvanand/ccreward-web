"use client";

import { useEffect, useState } from "react";
import { fetchSubscriptionStatus } from "@/core/services/api";

// The last answer, kept while the page is open: the header is drawn again on some page changes
let lastKnown = { uid: null, subscription: null };

/**
 * This account's Premium subscription, or null while it isn't known or there is none. Checked each
 * time `active` turns true (the account menu opens), so it costs nothing on page load and picks up
 * Premium just bought in the app. If a check fails, the last answer stays.
 */
export function usePremiumStatus(uid, active) {
  const [result, setResult] = useState(lastKnown);

  useEffect(() => {
    if (!uid || !active) return undefined;
    let cancelled = false;
    fetchSubscriptionStatus(uid).then(
      (status) => {
        if (cancelled) return;
        lastKnown = { uid, subscription: status?.is_premium === true ? status : null };
        setResult(lastKnown);
      },
      (error) => {
        if (!cancelled) console.warn("Could not check Premium:", error?.message);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [uid, active]);

  // Never show one account's Premium to the next one signed in
  return result.uid === uid ? result.subscription : null;
}

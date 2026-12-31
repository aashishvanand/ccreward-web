"use client";

import { useCallback, useEffect, useState } from "react";
import { listTelegramBotGrants } from "@/core/services/mcpApi";
import { onAppDisconnected, onTelegramBotConnected } from "@/core/utils/events";

/**
 * Whether this user has connected the Telegram bot. Checked each time `active` turns true (the
 * account menu opens), so it costs nothing on page load and picks up a sign-in just made in Telegram.
 * status: "loading" | "connected" | "disconnected" | "error" | "unavailable"
 */
export function useTelegramBot(uid, active) {
  const [result, setResult] = useState({ uid: null, status: "loading", grants: [] });

  useEffect(() => {
    if (!uid || !active) return undefined;
    let cancelled = false;
    listTelegramBotGrants().then(
      (grants) => {
        if (cancelled) return;
        const status = grants === null ? "unavailable" : grants.length ? "connected" : "disconnected";
        setResult({ uid, status, grants: grants ?? [] });
      },
      () => {
        if (!cancelled) setResult({ uid, status: "error", grants: [] });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [uid, active]);

  const forget = useCallback((grantId) => {
    setResult((prev) => {
      if (prev.status !== "connected") return prev;
      const grants = prev.grants.filter((g) => g.id !== grantId);
      return { ...prev, grants, status: grants.length ? "connected" : "disconnected" };
    });
  }, []);
  useEffect(() => onAppDisconnected(forget), [forget]);
  useEffect(
    () => onTelegramBotConnected(({ uid: owner, grants }) => setResult({ uid: owner, status: "connected", grants })),
    []
  );

  // Never show one account's connection to the next one signed in
  return result.uid === uid ? result : { uid, status: "loading", grants: [] };
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { listTelegramBotGrants } from "@/core/services/mcpApi";
import { onAppDisconnected, onTelegramBotConnected } from "@/core/utils/events";

/**
 * Whether this user has connected the Telegram bot. Checked each time `active` turns true (the
 * account menu opens), so it costs nothing on page load and picks up a sign-in just made in Telegram.
 * status: "loading" | "connected" | "disconnected" | "error" | "unavailable"
 */
export function useTelegramBot(uid, active) {
  const [result, setResult] = useState({ uid: null, status: "loading", grants: [] });

  const timesConnected = useRef(0); // so a check from before the bot connected can't undo it

  useEffect(() => {
    if (!uid || !active) return undefined;
    let cancelled = false;
    const before = timesConnected.current;
    const isStale = () => cancelled || timesConnected.current !== before;
    listTelegramBotGrants().then(
      (grants) => {
        if (isStale()) return;
        const status = grants === null ? "unavailable" : grants.length ? "connected" : "disconnected";
        setResult({ uid, status, grants: grants ?? [] });
      },
      () => {
        if (!isStale()) setResult({ uid, status: "error", grants: [] });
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
    () =>
      onTelegramBotConnected(({ uid: owner, grants }) => {
        if (owner !== uid) return;
        timesConnected.current += 1;
        setResult({ uid, status: "connected", grants });
      }),
    [uid]
  );

  // Never show one account's connection to the next one signed in
  return result.uid === uid ? result : { uid, status: "loading", grants: [] };
}

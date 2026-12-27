"use client";

import { useEffect, useRef } from "react";

const untilMidnight = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now;
};

/**
 * Runs check after each midnight on an open page, and when the visitor comes back to it: timers
 * stop while the computer sleeps. check decides whether the date it cares about has changed.
 */
export const useDayCheck = (check) => {
  const latest = useRef(check);
  latest.current = check;

  useEffect(() => {
    let timer;
    const wait = () => {
      timer = setTimeout(() => {
        latest.current();
        wait();
      }, untilMidnight());
    };
    wait();
    const checkVisible = () => {
      if (document.visibilityState === "visible") latest.current();
    };
    document.addEventListener("visibilitychange", checkVisible);
    window.addEventListener("focus", checkVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", checkVisible);
      window.removeEventListener("focus", checkVisible);
    };
  }, []);
};

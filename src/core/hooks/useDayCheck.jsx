"use client";

import { useEffect, useRef } from "react";

// A second past midnight: a timer that fires slightly early would still see the old day
const untilMidnight = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1) - now;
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
      if (document.visibilityState !== "visible") return;
      latest.current();
      // The sleep also delayed the timer
      clearTimeout(timer);
      wait();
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

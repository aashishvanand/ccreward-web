"use client";

import { useCallback, useEffect, useRef } from "react";
import { currentMonth } from "@/core/utils/cardAnswers";

const LONGEST_TIMEOUT = 2 ** 31 - 1; // about 24.8 days: a longer one would fire at once

const untilNextMonth = () => {
  const now = new Date();
  return Math.min(new Date(now.getFullYear(), now.getMonth() + 1, 1) - now, LONGEST_TIMEOUT);
};

/**
 * Calls onNewMonth when a month begins while the page is open, or when the visitor comes back to a
 * page left open since an earlier one. Returns a function that checks right away, for just before
 * the answers are used: true when it had to call onNewMonth.
 */
export const useNewMonth = (onNewMonth) => {
  const callback = useRef(onNewMonth);
  callback.current = onNewMonth;
  const month = useRef(null);

  const check = useCallback(() => {
    const now = currentMonth();
    if (month.current === now) return false;
    month.current = now;
    callback.current();
    return true;
  }, []);

  useEffect(() => {
    month.current = currentMonth();
    let timer;
    const wait = () => {
      timer = setTimeout(() => {
        check();
        wait();
      }, untilNextMonth());
    };
    wait();
    // Timers stop while the computer sleeps
    const checkVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", checkVisible);
    window.addEventListener("focus", checkVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", checkVisible);
      window.removeEventListener("focus", checkVisible);
    };
  }, [check]);

  return check;
};

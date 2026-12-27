"use client";

import { useCallback, useEffect, useRef } from "react";
import { currentMonth } from "@/core/utils/cardAnswers";
import { useDayCheck } from "./useDayCheck";

/**
 * Calls onNewMonth when a month begins while the page is open, or when the visitor comes back to a
 * page left open since an earlier one. Returns a function that checks right away, for just before
 * the answers are used: true when it had to call onNewMonth.
 */
export const useNewMonth = (onNewMonth) => {
  const callback = useRef(onNewMonth);
  callback.current = onNewMonth;
  const month = useRef(null);

  useEffect(() => {
    month.current = currentMonth();
  }, []);

  const check = useCallback(() => {
    const now = currentMonth();
    if (month.current === now) return false;
    month.current = now;
    callback.current();
    return true;
  }, []);
  useDayCheck(check);

  return check;
};

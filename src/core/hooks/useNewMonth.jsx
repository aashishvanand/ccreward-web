"use client";

import { useEffect, useRef } from "react";
import { currentMonth } from "@/core/utils/cardAnswers";

/** Calls onNewMonth when the visitor comes back to a page left open since an earlier month. */
export const useNewMonth = (onNewMonth) => {
  const callback = useRef(onNewMonth);
  callback.current = onNewMonth;

  useEffect(() => {
    let month = currentMonth();
    const check = () => {
      if (document.visibilityState !== "visible" || month === currentMonth()) return;
      month = currentMonth();
      callback.current();
    };
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
    };
  }, []);
};

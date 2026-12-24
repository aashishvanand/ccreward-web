"use client";

import { useCallback, useEffect, useRef } from "react";
import { useRegion } from "../providers/RegionContext";

/**
 * Lets a component ignore responses that arrive after the region has changed (or after it
 * unmounted), so one country's results never show up beside another's.
 *
 *   const startRequest = useRegionRequests();
 *   const isStale = startRequest();
 *   const data = await load();
 *   if (isStale()) return;
 */
export function useRegionRequests() {
  const { region } = useRegion();
  const version = useRef(0);

  useEffect(() => () => {
    version.current += 1;
  }, [region]);

  return useCallback(() => {
    const started = version.current;
    return () => version.current !== started;
  }, []);
}

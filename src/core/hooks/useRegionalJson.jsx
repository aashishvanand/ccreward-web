"use client";

import { useState, useEffect } from 'react';
import { useRegion } from '../providers/RegionContext';
import { setCachedJson } from '../utils/storage';

const CACHE_EXPIRATION = 24 * 60 * 60 * 1000; // 24 hours

const hasData = (data) =>
    data != null && !(Array.isArray(data) && data.length === 0);

const readCache = (key) => {
    try {
        const cached = localStorage.getItem(key);
        if (!cached) return null;
        const { data, timestamp } = JSON.parse(cached);
        return { data, isFresh: Date.now() - timestamp < CACHE_EXPIRATION };
    } catch {
        return null;
    }
};

// Several components on one page (landing hero + trending, card lists) use the same file:
// they share one request per URL while it is in progress.
const inFlight = new Map();

// Callers cache the result under their own key, so a caller that joins a shared request
// still gets its data cached.
function fetchShared(url) {
    if (!inFlight.has(url)) {
        const request = fetch(url)
            .then((response) => {
                if (!response.ok) throw new Error(`Failed to load ${url}`);
                return response.json();
            })
            .finally(() => inFlight.delete(url));
        inFlight.set(url, request);
    }
    return inFlight.get(url);
}

/**
 * Region-specific JSON from files.ccreward.app with a localStorage cache.
 *
 * - Server data (initialData for initialRegion) is used as is: no spinner, no
 *   refetch, nothing cleared on hydration.
 * - Otherwise shows cached data straight away and refreshes it in the background
 *   when it's older than a day, without clearing what's on screen.
 * - Data for a different region is never shown: on a region change the old
 *   data is dropped and the new region's data loads.
 * - `region` pins the data to one region (e.g. the /sg or /in route) instead of
 *   following the visitor's selected region.
 */
export function useRegionalJson({ cachePrefix, fileName, initialData = null, initialRegion = null, region: regionOverride = null }) {
    const context = useRegion();
    const region = regionOverride ? regionOverride.toUpperCase() : context.region;
    const isInitialized = regionOverride ? true : context.isInitialized;
    const [state, setState] = useState(() => ({
        data: hasData(initialData) ? initialData : null,
        // Without an explicit region, server data is assumed to match the first region seen
        region: hasData(initialData) ? (initialRegion?.toUpperCase() ?? null) : null,
        fromServer: hasData(initialData),
        error: null,
    }));

    useEffect(() => {
        if (!isInitialized || !region) return;

        // Server data for this region (or of unspecified region): adopt it, skip the fetch
        if (state.fromServer && (state.region === null || state.region === region)) {
            if (state.region === null) setState(s => ({ ...s, region }));
            return;
        }
        const regionCode = region.toLowerCase();
        const cacheKey = `${cachePrefix}${regionCode}`;
        const cached = readCache(cacheKey);

        if (cached) {
            setState({ data: cached.data, region, fromServer: false, error: null });
            if (cached.isFresh) return;
        } else if (state.region !== region) {
            // Never show another region's data while loading
            setState({ data: null, region, fromServer: false, error: null });
        }

        let cancelled = false;
        (async () => {
            try {
                const data = await fetchShared(`https://files.ccreward.app/${fileName}_${regionCode}.json`);
                setCachedJson(cacheKey, data);
                if (cancelled) return;
                setState({ data, region, fromServer: false, error: null });
            } catch (error) {
                if (cancelled) return;
                console.error(`Error loading ${fileName} for region:`, region, error);
                // Keep whatever is on screen (possibly expired cache)
                setState(s => ({ ...s, region, error }));
            }
        })();

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only on region changes
    }, [region, isInitialized, cachePrefix, fileName]);

    const matchesRegion = !region || state.region === null || state.region === region;
    const data = matchesRegion ? state.data : null;
    return {
        data,
        isLoading: data == null && !state.error,
        error: state.error,
    };
}

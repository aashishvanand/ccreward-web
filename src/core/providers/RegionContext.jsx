"use client";
// src/core/providers/RegionContext.jsx - FIXED: Single Modal Instance
import {
  createContext,
  use,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import RegionSelectionModal from '../../shared/components/layout/RegionSelectionModal';
import { isCrawler } from '../utils/deviceUtils';
import { safeSetItem } from '../utils/storage';
import { REGIONS, REGION_SLUGS } from '../config/regions';

export { REGIONS };

// "/in", "/in/...", "/sg", ...
const REGION_PATH = new RegExp(`^/(${REGION_SLUGS.join("|")})(?:/|$)`, "i");

// Create the context with default values
const RegionContext = createContext({
  region: null,
  setRegion: () => {},
  regionName: "Unknown",
  isLoading: true,
  hasUserSetRegion: false,
  isInitialized: false,
  showRegionModal: false,
});

// Simple validation function
const isValidRegion = (regionCode) => {
  return regionCode && Object.keys(REGIONS).includes(regionCode.toUpperCase());
};

// Pages whose content doesn't depend on the region
const REGION_NEUTRAL_PATHS = ['/faq', '/privacy', '/terms', '/howto'];

const shouldSkipRegionPicker = () =>
  isCrawler() ||
  REGION_NEUTRAL_PATHS.some((p) => window.location.pathname === p || window.location.pathname.startsWith(`${p}/`));

// Global flag to prevent multiple modal instances
let modalShown = false;
let initializationInProgress = false;

export function RegionProvider({ children }) {
  const [region, setRegion] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const [hasUserSetRegion, setHasUserSetRegion] = useState(false);
  const [showRegionModal, setShowRegionModal] = useState(false);
  const [detectedCountry, setDetectedCountry] = useState(null);
  const initRef = useRef(false);

  const updateRegion = useCallback((newRegion) => {
    if (!newRegion || !isValidRegion(newRegion)) return;

    try {
      const upperCaseRegion = newRegion.toUpperCase();

      try {
        localStorage.setItem("app-region", upperCaseRegion);
        localStorage.setItem("user-set-region", "true");
      } catch (storageError) {
        console.warn("Failed to save region to localStorage:", storageError);
      }

      setRegion(upperCaseRegion);
      setHasUserSetRegion(true);
      setShowRegionModal(false);
      setIsInitialized(true);
      setIsLoading(false);
      
      // Reset global flag when modal is closed
      modalShown = false;

      window.dispatchEvent(
        new CustomEvent("region-changed", {
          detail: { region: upperCaseRegion },
        })
      );
    } catch (error) {
      console.error("Error updating region:", error);
      // Fallback: forcefully close modal
      setShowRegionModal(false);
      modalShown = false;
    }
  }, []);

  const handleRegionSelect = useCallback((selectedRegion) => {
    updateRegion(selectedRegion);
  }, [updateRegion]);

  useEffect(() => {
    // Prevent multiple initializations
    if (initRef.current || initializationInProgress) {
      return;
    }
    
    initRef.current = true;
    initializationInProgress = true;

    async function initializeRegion() {
      if (typeof window === "undefined") {
        initializationInProgress = false;
        return;
      }

      // Region couldn't be auto-detected: ask the visitor, unless it's a crawler
      // or a region-neutral page, which get India without persisting it.
      const requestRegionChoice = () => {
        if (shouldSkipRegionPicker()) {
          setRegion("IN");
          setHasUserSetRegion(false);
          setIsInitialized(true);
          return;
        }
        // Show modal only if not already shown
        if (!modalShown) {
          modalShown = true;
          setShowRegionModal(true);
        }
      };

      try {
        // 1. Check URL Parameter for SEO (Highest Priority)
        // We use window.location because useSearchParams might not be available during initial hydration 
        // effectively outside of Next.js router context in some edge cases compared to Providers
        const urlParams = new URLSearchParams(window.location.search);
        // /in/... and /sg/... pages are region-specific: the path wins, so the
        // content matches the URL and crawlers never see the region picker.
        const pathRegion = window.location.pathname.match(REGION_PATH)?.[1];
        const urlRegion = pathRegion || urlParams.get('region');

        if (urlRegion && isValidRegion(urlRegion)) {
           const upperUrlRegion = urlRegion.toUpperCase();
           // The API layer and the calculator read app-region, so keep it in step
           // with the URL; otherwise a visitor saved as SG gets SG API data on an
           // /in page. A changed region no longer counts as the visitor's own choice.
           if (localStorage.getItem("app-region") !== upperUrlRegion) {
             safeSetItem("app-region", upperUrlRegion);
             safeSetItem("user-set-region", "false");
           }
           setRegion(upperUrlRegion);
           // We do NOT set user-set-region to true for URL params to avoid persistent override from a temporary link
           // But we treat it as initialized.
           setHasUserSetRegion(false); 
           setIsInitialized(true);
           setIsLoading(false);
           initializationInProgress = false;
           return;
        }

        const savedRegion = localStorage.getItem("app-region");
        const userSetRegion = localStorage.getItem("user-set-region") === "true";

        if (savedRegion && isValidRegion(savedRegion)) {
          setRegion(savedRegion.toUpperCase());
          setHasUserSetRegion(userSetRegion);
          setIsInitialized(true);
          setIsLoading(false);
          initializationInProgress = false;
          return;
        }

        try {
          // Use our own Cloudflare Worker endpoint for geo-detection.
          // This avoids leaking the user's IP to a third party (ipinfo.io)
          // and uses Cloudflare's built-in cf.country which is free and fast.
          const response = await fetch("/_geo");
          if (response.ok) {
            const data = await response.json();
            const countryCode = data.country?.toUpperCase();
            setDetectedCountry(countryCode);

            if (Object.keys(REGIONS).includes(countryCode)) {
              // Auto-detect supported region
              // Only save if we are auto-detecting, not overrides
              safeSetItem("app-region", countryCode);
              safeSetItem("user-set-region", "false");
              setRegion(countryCode);
              setHasUserSetRegion(false);
              setIsInitialized(true);
            } else {
              requestRegionChoice();
            }
          } else {
            requestRegionChoice();
          }
        } catch (error) {
          console.error("❌ [RegionContext] Error detecting region:", error);
          requestRegionChoice();
        }
      } catch (error) {
        console.error("❌ [RegionContext] Unexpected error:", error);
        // Fallback to default
        setRegion("IN");
        setIsInitialized(true);
      } finally {
        setIsLoading(false);
        initializationInProgress = false;
      }
    }

    // Runs right away: the URL and localStorage checks are synchronous, so
    // returning visitors get their region in the first effect pass. Only
    // first-time visitors wait for the /_geo lookup.
    initializeRegion();
  }, []);

  // Global event listener to prevent multiple modals across different provider instances
  useEffect(() => {
    const handleRegionModalEvent = (event) => {
      if (event.detail.action === 'close') {
        setShowRegionModal(false);
        modalShown = false;
      }
    };

    window.addEventListener('region-modal-control', handleRegionModalEvent);
    return () => {
      window.removeEventListener('region-modal-control', handleRegionModalEvent);
    };
  }, []);

  return (
    <RegionContext.Provider
      value={{
        region,
        setRegion: updateRegion,
        regionName: region ? REGIONS[region] : "Unknown",
        isLoading,
        hasUserSetRegion,
        isInitialized,
        showRegionModal,
      }}
    >
      {children}
      {/* Only render modal if this is the primary instance and modal should be shown */}
      {showRegionModal && !initializationInProgress && (
        <RegionSelectionModal
          open={showRegionModal}
          onRegionSelect={handleRegionSelect}
          detectedCountry={detectedCountry}
        />
      )}
    </RegionContext.Provider>
  );
}

export function useRegion() {
  const context = use(RegionContext);
  if (!context) {
    throw new Error("useRegion must be used within a RegionProvider");
  }
  return context;
}
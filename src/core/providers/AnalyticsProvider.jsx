// src/core/providers/AnalyticsProvider.jsx - Enhanced with Crashlytics
"use client";

import { useRef, useEffect, useState } from "react";
import { initTurnstile } from "../services/turnstile";
import {
  initializeAnalytics,
  setUserAnalytics,
  logPageView,
} from "../services/analytics";
import {
  initializeCrashlytics,
  setCrashlyticsUserId,
  logBreadcrumb,
} from "../services/crashlytics";
import { useAuth } from "./AuthContext";
import { usePathname } from "next/navigation";
import { getSafePageUrl, getSafeReferrer } from "../utils/safeUrl";
import { whenIdle } from "@/core/utils/scheduler";
import { isAnalyticsAllowed, onAnalyticsConsentChange } from "../services/consent";

// Point gtag at a URL without query string or fragment, so email-link codes and
// checkout ids never reach analytics. Applies to every later event.
const setSafePageLocation = () => {
  if (typeof window.gtag !== "function") return;
  window.gtag("set", {
    page_location: getSafePageUrl(),
    page_referrer: getSafeReferrer(),
  });
};

// Set up gtag for Firebase Analytics. Runs once, and only after the visitor accepted.
const setupGtag = () => {
  if (window.gtagInitialized) return;
  window.gtagInitialized = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
  setSafePageLocation();

  const measurementId = process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID;
  if (!measurementId) return;
  window.gtag("config", measurementId, {
    page_path: window.location.pathname,
    page_location: getSafePageUrl(),
    send_page_view: false, // We'll handle page views manually
    custom_map: {
      custom_error: "error_name",
      custom_user_id: "user_id",
      custom_session_id: "session_id",
    },
  });

  // Enhanced error tracking
  window.gtag("config", measurementId, {
    transport_type: "beacon",
    anonymize_ip: true,
  });
};

// Google Analytics and Firebase Performance. Resolves to false without loading
// anything until the visitor has accepted analytics (see core/services/consent.js).
const startAnalytics = async () => {
  if (!isAnalyticsAllowed()) return false;
  setupGtag();
  try {
    // Firebase Analytics injects gtag.js itself (no separate <Script>), so
    // loading it here in idle time keeps it off the critical path.
    const { isSupported } = await import("firebase/analytics");
    if (!(await isSupported())) return false;
  } catch (e) {
    console.warn("Firebase analytics import failed", e);
    return false;
  }
  // Idempotent: calls getAnalytics(), sets up web-vitals and network observers once.
  return initializeAnalytics();
};

// whenIdle now lives in core/utils/scheduler.js and is shared with AuthContext.

export function AnalyticsProvider({ children }) {
  const initialized = useRef(false);
  // Crash reporting and Turnstile are set up (these don't depend on the analytics choice)
  const [analyticsReady, setAnalyticsReady] = useState(false);
  // The visitor accepted and Google Analytics is running
  const [measuring, setMeasuring] = useState(false);
  const { user } = useAuth();
  const pathname = usePathname();
  const currentPath = useRef("");
  const loggedPath = useRef("");

  // Initialize analytics services
  useEffect(() => {
    const initializeAllAnalytics = async () => {
      if (!initialized.current && typeof window !== "undefined") {
        try {
          const measuringNow = await startAnalytics();
          // The choice may have changed while the SDKs were loading
          if (measuringNow && isAnalyticsAllowed()) setMeasuring(true);

          // Initialize Crashlytics-like error reporting
          const crashlyticsReady = await initializeCrashlytics();

          // Microsoft Clarity loads from /scripts/clarity.js in the root layout

          // Pre-load Turnstile for bot protection (non-blocking)
          initTurnstile();

          initialized.current = true;
          setAnalyticsReady(true);

          // Log initial breadcrumb
          logBreadcrumb("Analytics services initialized", "info", {
            firebase_analytics: measuringNow,
            crashlytics: crashlyticsReady,
          });

        } catch (error) {
          console.error("❌ Failed to initialize analytics:", error);
          // Record this initialization error
          if (typeof window !== "undefined") {
            setTimeout(() => {
              import("../services/crashlytics").then(({ recordFatalError }) => {
                recordFatalError("analytics_initialization_failed", {
                  error_message: error.message,
                  error_stack: error.stack,
                });
              });
            }, 1000);
          }
        }
      }
    };

    return whenIdle(initializeAllAnalytics);
  }, []);

  // Accepting in the consent banner starts analytics on this page, without a reload;
  // declining or withdrawing consent (also in another tab) ends it
  useEffect(() => onAnalyticsConsentChange(async ({ detail }) => {
    if (detail !== "granted") {
      setMeasuring(false);
      return;
    }
    const started = await startAnalytics();
    // The choice may have changed again while the SDKs were loading
    setMeasuring(started && isAnalyticsAllowed());
  }), []);

  // Tell analytics who is signed in, also when they accept after signing in
  useEffect(() => {
    if (!measuring || !user) return;
    setUserAnalytics(user.uid, {
      signupMethod: "google",
      emailVerified: user.emailVerified || false,
      creationTime: user.metadata?.creationTime,
      lastSignInTime: user.metadata?.lastSignInTime,
    });
  }, [user, measuring]);

  // Track user authentication changes
  useEffect(() => {
    if (analyticsReady && user && initialized.current) {
      try {
        // Set user ID for crashlytics
        setCrashlyticsUserId(user.uid);

        // Log breadcrumb for user authentication. The user id itself goes
        // through setUserId above, not as an event parameter.
        logBreadcrumb("User authenticated", "user", {
          email_verified: user.emailVerified || false,
        });
      } catch (error) {
        console.error("Error updating user analytics:", error);
      }
    }
  }, [user, analyticsReady]);

  // Track page views: the page they accepted on (or loaded) and every client-side navigation
  useEffect(() => {
    if (!measuring) return;
    const newPath = window.location.pathname;
    const previousPath = loggedPath.current;
    if (newPath === previousPath) return;
    loggedPath.current = newPath;

    setSafePageLocation();
    logPageView(newPath, previousPath
      ? { previous_page: previousPath, navigation_type: "route_change" }
      : { navigation_type: "initial_load" });
  }, [measuring, pathname]);

  // Navigation breadcrumbs for crash reports
  useEffect(() => {
    if (!analyticsReady || typeof window === "undefined") return;
    const newPath = window.location.pathname;
    const previousPath = currentPath.current;
    if (newPath === previousPath) return;
    currentPath.current = newPath;

    if (previousPath) {
      logBreadcrumb(`Navigated to ${newPath}`, "navigation", {
        from: previousPath,
        to: newPath,
      });
    }
  }, [analyticsReady, pathname]);

  // Track visibility changes for engagement
  useEffect(() => {
    if (analyticsReady && typeof window !== "undefined") {
      let visibilityStartTime = Date.now();

      const handleVisibilityChange = () => {
        if (document.hidden) {
          // Page became hidden
          const engagementTime = Date.now() - visibilityStartTime;
          logBreadcrumb("Page hidden", "user", {
            engagement_time: engagementTime,
            page: window.location.pathname,
          });
        } else {
          // Page became visible
          visibilityStartTime = Date.now();
          logBreadcrumb("Page visible", "user", {
            page: window.location.pathname,
          });
        }
      };

      document.addEventListener("visibilitychange", handleVisibilityChange);

      return () => {
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange
        );
      };
    }
  }, [analyticsReady]);

  return (
    <>
      {children}
    </>
  );
}

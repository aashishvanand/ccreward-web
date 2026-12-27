'use client';
import PropTypes from 'prop-types';
import { createContext, use, useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { getFirebaseAuth, firebaseApp } from '@/firebase';
import { resetUsageState } from '../services/usageLimitService';
import { clearServerLimitsCache } from '../services/api';
import { isAnalyticsDenied } from '../services/consent';
import { whenIdle } from '@/core/utils/scheduler';
import { clearCardAnswers } from '@/core/utils/cardAnswers';
import { clearDueDays } from '@/core/utils/dueDays';
import { clearPointsBalances } from '@/core/utils/pointsBalances';
import { blockedSignInMessage } from '@/core/utils/authErrors';
import { useRouter, usePathname } from "next/navigation";
import SignInDialog from '@/shared/components/auth/SignInDialog';
import { BlockedSignInContext } from '@/shared/components/auth/blockedSignIn';
import AppsIcon from '@mui/icons-material/Apps';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import { Alert, Snackbar } from '@mui/material';

const AuthContext = createContext();

// Define which routes require authentication
const PROTECTED_ROUTES = [
  {
    path: '/my-cards',
    title: 'Sign in to see your cards',
    message: 'Your saved cards belong to your account. Sign in to view and manage them.',
    Icon: CreditCardIcon,
  },
  {
    path: '/milestones',
    title: 'Sign in to see your milestones',
    message: 'This page lists the spend milestones on your saved cards. Sign in to view them.',
    Icon: EmojiEventsIcon,
  },
  {
    path: '/connected-apps',
    title: 'Sign in to see your connected apps',
    message: 'Connected apps belong to your account. Sign in to view and disconnect them.',
    Icon: AppsIcon,
  },
];

// getAnalytics() loads gtag.js, so nothing here may call it once the visitor has declined
// analytics. Never throws: a failed event must not turn a working sign-in into an error.
const logAuthEvent = async (name, params) => {
  if (isAnalyticsDenied()) return;
  try {
    const { getAnalytics, logEvent } = await import('firebase/analytics');
    // They may have declined while the SDK was loading
    if (isAnalyticsDenied()) return;
    logEvent(getAnalytics(firebaseApp), name, params);
  } catch (e) {
    console.warn('Analytics error', e);
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isNewUser, setIsNewUser] = useState(false);
  // Why the server refused a sign-in, shown here so every sign-in button reports it
  const [blockedMessage, setBlockedMessage] = useState(null);
  const [openDialogs, setOpenDialogs] = useState(0);
  const authRef = useRef(null);

  const clearBlocked = useCallback(() => setBlockedMessage(null), []);
  const trackDialog = useCallback(() => {
    setOpenDialogs((count) => count + 1);
    return () => {
      setOpenDialogs((count) => count - 1);
      setBlockedMessage(null);
    };
  }, []);
  const blockedSignIn = useMemo(
    () => ({ message: blockedMessage, clear: clearBlocked, trackDialog }),
    [blockedMessage, clearBlocked, trackDialog]
  );

  useEffect(() => {
    let unsubscribe;
    let cancelled = false;

    // Auth startup is deferred to idle time so it never competes with the
    // initial render: anonymous visitors on landing/SEO pages don't wait for
    // Firebase Auth, and the Turnstile script (pulled in by App Check) stays
    // off the critical path. getFirebaseAuth() initializes App Check first so
    // Auth requests carry a token; the token (and the Turnstile script) is only
    // fetched when Auth or the API actually makes a request.
    const cancelIdle = whenIdle(() => {
      (async () => {
        const { auth } = await getFirebaseAuth();
        const { onAuthStateChanged } = await import('firebase/auth');
        if (cancelled) return;
        authRef.current = auth;

        unsubscribe = onAuthStateChanged(auth, (user) => {
          if (user) {
            const isNew = user.metadata.creationTime === user.metadata.lastSignInTime;
            setUser(user);
            setIsNewUser(isNew);
            // Log sign_up event if it's a new user
            if (isNew) {
              const signInMethod = user.providerData?.[0]?.providerId === 'apple.com' ? 'apple' : 'google';
              logAuthEvent('sign_up', { method: signInMethod });
            }
          } else {
            setUser(null);
            setIsNewUser(false);
            // Also runs for a sign-out in another tab and after deleting the account
            clearPointsBalances();
            clearCardAnswers();
            clearDueDays();
          }
          setLoading(false);
        });
      })();
    });

    return () => {
      cancelled = true;
      cancelIdle();
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setBlockedMessage(null);
    try {
      // Auth may not be initialized yet if the user clicks before the idle
      // callback has run; getFirebaseAuth() is memoized, so this is cheap.
      const { auth, googleProvider } = await getFirebaseAuth();
      const { signInWithPopup } = await import('firebase/auth');
      const result = await signInWithPopup(auth, googleProvider);
      logAuthEvent('login', { method: 'google' });
      return result.user;
    } catch (error) {
      console.error("Error signing in with Google", error);
      setBlockedMessage(blockedSignInMessage(error));
      logAuthEvent('error', {
        error_code: error.code,
        error_message: error.message,
      });
      throw error;
    }
  }, []);

  const signInWithApple = useCallback(async () => {
    setBlockedMessage(null);
    try {
      const { auth, appleProvider } = await getFirebaseAuth();
      const { signInWithPopup } = await import('firebase/auth');
      const result = await signInWithPopup(auth, appleProvider);
      logAuthEvent('login', { method: 'apple' });
      return result.user;
    } catch (error) {
      console.error("Error signing in with Apple", error);
      setBlockedMessage(blockedSignInMessage(error));
      logAuthEvent('error', {
        error_code: error.code,
        error_message: error.message,
      });
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      const { auth } = await getFirebaseAuth();
      const { signOut } = await import('firebase/auth');
      await signOut(auth);
      // Drop any limits fetch still in flight, so it can't restore this account's limits after sign-out.
      clearServerLimitsCache();
      logAuthEvent('logout');
      setUser(null);
      setIsNewUser(false);
      resetUsageState();
      if (typeof window !== 'undefined') {
        const keysToRemove = Object.keys(localStorage).filter(key =>
          key.startsWith('userCardsCache_') || key.startsWith('userCardsCacheTimestamp_')
        );
        keysToRemove.forEach(key => localStorage.removeItem(key));
        localStorage.removeItem('calculationCount');
      }

    } catch (error) {
      console.error("Error signing out", error);
      logAuthEvent('error', {
        error_code: error.code,
        error_message: error.message,
      });
      throw error;
    }
  }, []);

  const deleteAccount = useCallback(async () => {
    try {
      if (!authRef.current?.currentUser) throw new Error("No user logged in");

      // 1. Delete user from Firebase Auth. This triggers ccreward-api /webhook/user-deleted,
      //    which deletes the user's cards from D1 and revokes the MCP key (which also ends
      //    any OAuth access, since OAuth tokens run on the same mcp:<uid> credentials).
      const { deleteUser } = await import('firebase/auth');
      await deleteUser(authRef.current.currentUser);
      clearServerLimitsCache();

      // 2. Analytics
      logAuthEvent('delete_account');

      // 3. Cleanup local state
      setUser(null);
      setIsNewUser(false);
      resetUsageState();

      if (typeof window !== 'undefined') {
        const keysToRemove = Object.keys(localStorage).filter(key =>
          key.startsWith('userCardsCache_') || key.startsWith('userCardsCacheTimestamp_')
        );
        keysToRemove.forEach(key => localStorage.removeItem(key));
        localStorage.removeItem('calculationCount');
      }

    } catch (error) {
      console.error("Error deleting account", error);
      logAuthEvent('error', {
        error_code: error.code,
        error_message: error.message,
      });
      throw error;
    }
  }, []);

  const isAuthenticated = useCallback(() => {
    return !!user;
  }, [user]);

  const markUserAsNotNew = useCallback(() => {
    setIsNewUser(false);
  }, []);

  // Memoized value: consumers only re-render when the auth state actually
  // changes, not on every provider render.
  const value = useMemo(() => ({
    user,
    signInWithGoogle,
    signInWithApple,
    logout,
    isAuthenticated,
    loading,
    isNewUser,
    markUserAsNotNew,
    deleteAccount,
  }), [user, loading, isNewUser, signInWithGoogle, signInWithApple, logout, isAuthenticated, markUserAsNotNew, deleteAccount]);

  return (
    <AuthContext.Provider value={value}>
      <BlockedSignInContext.Provider value={blockedSignIn}>
        <RouteGuard>
          {children}
        </RouteGuard>
      </BlockedSignInContext.Provider>
      {blockedMessage && openDialogs === 0 && (
        <Snackbar open anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
          <Alert severity="error" variant="filled" onClose={clearBlocked}>
            {blockedMessage}
          </Alert>
        </Snackbar>
      )}
    </AuthContext.Provider>
  );
}

// Route protection lives in this child component so the AuthProvider itself
// doesn't depend on usePathname/useRouter and re-render on every navigation.
// Only RouteGuard re-renders when the route changes. Signed-out visitors on
// a protected route get the sign-in dialog on the page itself — not a silent
// redirect to / with no explanation.
function RouteGuard({ children }) {
  const { user, loading, signInWithGoogle, signInWithApple } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || '';

  const protectedRoute = PROTECTED_ROUTES.find(
    ({ path }) => pathname === path || pathname.startsWith(`${path}/`)
  );
  const needsSignIn = !loading && !user && protectedRoute;

  return (
    <>
      {needsSignIn && (
        <SignInDialog
          open
          onGoogleSignIn={signInWithGoogle}
          onAppleSignIn={signInWithApple}
          title={protectedRoute.title}
          message={protectedRoute.message}
          icon={<protectedRoute.Icon color="primary" sx={{ fontSize: 40 }} />}
          cancelLabel="Go home"
          onCancel={() => router.push('/')}
        />
      )}
      {children}
    </>
  );
}

AuthProvider.propTypes = {
  children: PropTypes.node.isRequired,
};


export function useAuth() {
  const context = use(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

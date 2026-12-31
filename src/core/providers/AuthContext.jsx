'use client';
import PropTypes from 'prop-types';
import { createContext, use, useEffect, useState, useRef, useMemo, useCallback } from 'react';
import { getFirebaseAuth, firebaseApp } from '@/firebase';
import { resetUsageState } from '../services/usageLimitService';
import { clearServerLimitsCache } from '../services/api';
import { isAnalyticsAllowed } from '../services/consent';
import { usePhone } from '@/core/hooks/usePhone';
import { whenIdle } from '@/core/utils/scheduler';
import { clearCardAnswers } from '@/core/utils/cardAnswers';
import { clearDueDays } from '@/core/utils/dueDays';
import { clearPointsBalances } from '@/core/utils/pointsBalances';
import CopyDetailsButton from '@/shared/components/ui/CopyDetailsButton';
import { signInProblem } from '@/core/utils/authErrors';
import { onSessionExpired } from '@/core/utils/events';
import { useRouter, usePathname } from "next/navigation";
import SignInDialog from '@/shared/components/auth/SignInDialog';
import { BlockedSignInContext } from '@/shared/components/auth/blockedSignIn';
import AppsIcon from '@mui/icons-material/Apps';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import { Alert, Button, Snackbar } from '@mui/material';

const AuthContext = createContext();

const SESSION_ENDED_MESSAGE = 'Your session ended. Sign in again to see your cards.';
const START_FAILED_MESSAGE = "We couldn't check whether you're signed in. Check your connection and try again.";

// Define which routes require authentication
const PROTECTED_ROUTES = [
  {
    path: '/my-cards',
    title: 'Sign in to see your cards',
    message: 'Your saved cards belong to your account. Sign in to view and manage them.',
    Icon: CreditCardIcon,
    // Phones get the app page there (PhoneAppGate), which needs no sign-in
    isAppOnPhones: true,
  },
  {
    path: '/milestones',
    title: 'Sign in to see your milestones',
    message: 'This page lists the spend milestones on your saved cards. Sign in to view them.',
    Icon: EmojiEventsIcon,
    isAppOnPhones: true,
  },
  {
    path: '/connected-apps',
    title: 'Sign in to see your connected apps',
    message: 'Connected apps belong to your account. Sign in to view and disconnect them.',
    Icon: AppsIcon,
  },
];

// getAnalytics() loads gtag.js, so nothing here may call it until the visitor has accepted
// analytics. Never throws: a failed event must not turn a working sign-in into an error.
const logAuthEvent = async (name, params) => {
  if (!isAnalyticsAllowed()) return;
  try {
    const { getAnalytics, logEvent } = await import('firebase/analytics');
    // They may have changed their choice while the SDK was loading
    if (!isAnalyticsAllowed()) return;
    logEvent(getAnalytics(firebaseApp), name, params);
  } catch (e) {
    console.warn('Analytics error', e);
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isNewUser, setIsNewUser] = useState(false);
  // Why the last sign-in failed ({ message, severity, details }), shown here so every sign-in button reports it
  const [signInIssue, setSignInIssue] = useState(null);
  const [sessionEnded, setSessionEnded] = useState(false);
  const [signInAgainOpen, setSignInAgainOpen] = useState(false);
  // Firebase Auth didn't load. Raising startAttempt runs the startup effect again.
  const [startFailed, setStartFailed] = useState(false);
  const [startAttempt, setStartAttempt] = useState(0);
  const [openDialogs, setOpenDialogs] = useState(0);
  const authRef = useRef(null);
  const lastUidRef = useRef(null);

  const clearIssue = useCallback(() => setSignInIssue(null), []);
  const trackDialog = useCallback(() => {
    setOpenDialogs((count) => count + 1);
    return () => {
      setOpenDialogs((count) => count - 1);
      setSignInIssue(null);
    };
  }, []);
  const blockedSignIn = useMemo(
    () => ({
      message: signInIssue?.message ?? null,
      severity: signInIssue?.severity ?? 'error',
      details: signInIssue?.details ?? null,
      clear: clearIssue,
      trackDialog,
    }),
    [signInIssue, clearIssue, trackDialog]
  );

  useEffect(() => onSessionExpired((uid) => {
    // A late answer for the previous account says nothing about the one signed in now. With nobody
    // signed in it still counts: Firebase signs out by itself when a sign-in ends.
    if (uid && lastUidRef.current && uid !== lastUidRef.current) return;
    setSessionEnded(true);
  }), []);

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
        setStartFailed(false);

        unsubscribe = onAuthStateChanged(auth, (user) => {
          // The previous account's usage must not show for the next one, or after a sign-out
          // that didn't go through logout() (another tab, or an ended session)
          if (lastUidRef.current && lastUidRef.current !== user?.uid) {
            clearServerLimitsCache();
            resetUsageState();
          }
          lastUidRef.current = user?.uid ?? null;
          if (user) {
            const isNew = user.metadata.creationTime === user.metadata.lastSignInTime;
            setUser(user);
            setSessionEnded(false);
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
      })().catch((error) => {
        if (cancelled) return;
        // Without this the pages would wait for the sign-in check forever
        console.error('Could not start sign-in', error);
        setStartFailed(true);
        setLoading(false);
      });
    });

    return () => {
      cancelled = true;
      cancelIdle();
      if (unsubscribe) unsubscribe();
    };
  }, [startAttempt]);

  // Shared by both providers. Every failure is reported from here (Snackbar or open dialog),
  // so callers only need to catch it.
  const signInWith = useCallback(async (method) => {
    setSignInIssue(null);
    try {
      // Auth may not be initialized yet if the user clicks before the idle
      // callback has run; getFirebaseAuth() is memoized, so this is cheap.
      const { auth, googleProvider, appleProvider } = await getFirebaseAuth();
      const { signInWithPopup } = await import('firebase/auth');
      const result = await signInWithPopup(auth, method === 'apple' ? appleProvider : googleProvider);
      setSessionEnded(false);
      if (authRef.current) {
        // Signing in again as the same user doesn't fire onAuthStateChanged
        setUser(result.user);
      } else {
        // The first start failed, so nothing listens for sign-in changes yet
        setStartAttempt((attempt) => attempt + 1);
      }
      logAuthEvent('login', { method });
      return result.user;
    } catch (error) {
      console.error(`Error signing in with ${method}`, error);
      setSignInIssue(signInProblem(error));
      logAuthEvent('error', {
        error_code: error.code,
        error_message: error.message,
      });
      throw error;
    }
  }, []);

  const signInWithGoogle = useCallback(() => signInWith('google'), [signInWith]);
  const signInWithApple = useCallback(() => signInWith('apple'), [signInWith]);

  // Firebase only deletes an account soon after a sign-in. Uses the provider they signed in with.
  // uid: the account that asked. Another tab can switch the account at any time.
  const reauthenticate = useCallback(async (uid) => {
    const { auth, googleProvider, appleProvider } = await getFirebaseAuth();
    const { reauthenticateWithPopup } = await import('firebase/auth');
    if (!uid || auth.currentUser?.uid !== uid) throw new Error('The account has changed');
    const isApple = auth.currentUser.providerData?.[0]?.providerId === 'apple.com';
    await reauthenticateWithPopup(auth.currentUser, isApple ? appleProvider : googleProvider);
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
      setSessionEnded(false);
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

  // uid: the account the user confirmed deleting, never whichever one is signed in by now
  const deleteAccount = useCallback(async (uid) => {
    try {
      // 1. Delete user from Firebase Auth. This triggers ccreward-api /webhook/user-deleted,
      //    which deletes the user's cards from D1 and revokes the MCP key (which also ends
      //    any OAuth access, since OAuth tokens run on the same mcp:<uid> credentials).
      const { deleteUser } = await import('firebase/auth');
      const currentUser = authRef.current?.currentUser;
      if (!uid || currentUser?.uid !== uid) throw new Error('The account has changed');
      await deleteUser(currentUser);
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
    reauthenticate,
  }), [user, loading, isNewUser, signInWithGoogle, signInWithApple, logout, isAuthenticated, markUserAsNotNew, deleteAccount, reauthenticate]);

  const retryStart = () => {
    setStartFailed(false);
    setLoading(true);
    setStartAttempt((attempt) => attempt + 1);
  };

  let notice = null;
  if (signInIssue) {
    notice = (
      <AuthNotice
        severity={signInIssue.severity}
        details={signInIssue.details}
        onClose={clearIssue}
        // Closing the window was their own choice, so that note leaves by itself
        autoHideDuration={signInIssue.severity === 'info' ? 6000 : null}
      >
        {signInIssue.message}
      </AuthNotice>
    );
  } else if (sessionEnded) {
    notice = (
      <AuthNotice
        severity="warning"
        onClose={() => setSessionEnded(false)}
        actionLabel="Sign in again"
        onAction={() => setSignInAgainOpen(true)}
      >
        {SESSION_ENDED_MESSAGE}
      </AuthNotice>
    );
  } else if (startFailed) {
    notice = (
      <AuthNotice
        severity="warning"
        onClose={() => setStartFailed(false)}
        actionLabel="Try again"
        onAction={retryStart}
      >
        {START_FAILED_MESSAGE}
      </AuthNotice>
    );
  }

  return (
    <AuthContext.Provider value={value}>
      <BlockedSignInContext.Provider value={blockedSignIn}>
        <RouteGuard
          notice={(sessionEnded && SESSION_ENDED_MESSAGE) || (startFailed && START_FAILED_MESSAGE) || null}
          onRetry={startFailed && !sessionEnded ? retryStart : undefined}
        >
          {children}
        </RouteGuard>
        <SignInDialog
          open={signInAgainOpen}
          onClose={() => setSignInAgainOpen(false)}
          onCancel={() => setSignInAgainOpen(false)}
          onGoogleSignIn={() => signInWithGoogle().then(() => setSignInAgainOpen(false), () => {})}
          onAppleSignIn={() => signInWithApple().then(() => setSignInAgainOpen(false), () => {})}
          title="Sign in again"
          message={SESSION_ENDED_MESSAGE}
        />
      </BlockedSignInContext.Provider>
      {/* One notice at a time. An open sign-in dialog shows the same words itself. */}
      {openDialogs === 0 && notice}
    </AuthContext.Provider>
  );
}

function AuthNotice({ severity, onClose, autoHideDuration = null, actionLabel, onAction, details, children }) {
  return (
    <Snackbar
      open
      autoHideDuration={autoHideDuration}
      onClose={(event, reason) => reason === 'timeout' && onClose()}
      // One that stays until it's dealt with goes under the header: a page's own error, often from
      // the same cause, is at the bottom. Others stay clear of the analytics notice there.
      anchorOrigin={{ vertical: onAction ? 'top' : 'bottom', horizontal: 'center' }}
      sx={onAction
        ? { top: { xs: 72, sm: 80 } }
        : {
          bottom: {
            xs: 'calc(var(--consent-banner-space, 0px) + 8px)',
            sm: 'calc(var(--consent-banner-space, 0px) + 24px)',
          },
        }}
    >
      <Alert
        severity={severity}
        variant="filled"
        onClose={onClose}
        // A custom action replaces the close button, so it needs its own
        action={onAction || details ? (
          <>
            {onAction && <Button color="inherit" size="small" onClick={onAction}>{actionLabel}</Button>}
            {details && <CopyDetailsButton details={details} />}
            <Button color="inherit" size="small" onClick={onClose}>Close</Button>
          </>
        ) : undefined}
      >
        {children}
      </Alert>
    </Snackbar>
  );
}

AuthNotice.propTypes = {
  severity: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
  autoHideDuration: PropTypes.number,
  actionLabel: PropTypes.string,
  onAction: PropTypes.func,
  details: PropTypes.string,
  children: PropTypes.node.isRequired,
};

// Route protection lives in this child component so the AuthProvider itself
// doesn't depend on usePathname/useRouter and re-render on every navigation.
// Only RouteGuard re-renders when the route changes. Signed-out visitors on
// a protected route get the sign-in dialog on the page itself — not a silent
// redirect to / with no explanation.
// `notice` replaces the page's own message when the sign-in ended or couldn't be checked.
// `onRetry` checks the sign-in again: the dialog hides the notice that offers it elsewhere.
function RouteGuard({ notice, onRetry, children }) {
  const { user, loading, signInWithGoogle, signInWithApple } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || '';

  const protectedRoute = PROTECTED_ROUTES.find(
    ({ path }) => pathname === path || pathname.startsWith(`${path}/`)
  );
  const phone = usePhone();
  const needsSignIn = !loading && !user && protectedRoute && !(phone && protectedRoute.isAppOnPhones);

  return (
    <>
      {needsSignIn && (
        <SignInDialog
          open
          onGoogleSignIn={signInWithGoogle}
          onAppleSignIn={signInWithApple}
          title={protectedRoute.title}
          message={notice || protectedRoute.message}
          onRetry={onRetry}
          icon={<protectedRoute.Icon color="primary" sx={{ fontSize: 40 }} />}
          cancelLabel="Go home"
          onCancel={() => router.push('/')}
        />
      )}
      {children}
    </>
  );
}

RouteGuard.propTypes = {
  notice: PropTypes.string,
  onRetry: PropTypes.func,
  children: PropTypes.node,
};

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

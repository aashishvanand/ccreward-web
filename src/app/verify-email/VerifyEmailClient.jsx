"use client";

import { useCallback, useEffect, useState } from 'react';
import { usePhone } from '@/core/hooks/usePhone';
import { Box, Button, CircularProgress, Container, Paper, Typography } from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import MarkEmailReadRoundedIcon from '@mui/icons-material/MarkEmailReadRounded';
import Header from '@/shared/components/layout/Header';
import Footer from '@/shared/components/layout/Footer';
import { getFirebaseAuth } from '@/firebase';

const CODE_KEY = 'verify-email-code';
// The last code this browser verified, so opening the same link again can say so
const USED_CODE_KEY = 'verify-email-used-code';

const wasUsedHere = (code) => {
  try { return localStorage.getItem(USED_CODE_KEY) === code; } catch { return false; }
};

// Firebase says "invalid" for a used link as well as a broken one. Anything else (no connection,
// too many tries) isn't about the link, so it can be tried again.
const failedState = (error, code) => {
  if (wasUsedHere(code)) return 'used';
  if (error?.code === 'auth/expired-action-code') return 'expired';
  if (error?.code === 'auth/invalid-action-code') return 'invalid';
  return 'failed';
};

// checking → ready → verifying → verified, or: used (verified here before), expired,
// invalid (used elsewhere or malformed), failed (can be tried again)
export default function VerifyEmailClient() {
  const [state, setState] = useState('checking');
  const [email, setEmail] = useState('');
  const [oobCode, setOobCode] = useState(null);

  // checkActionCode only reads the code; applying it waits for the button, so mail
  // scanners that open links ahead of the user can't use it up
  const check = useCallback(async (code) => {
    setState('checking');
    try {
      const { auth } = await getFirebaseAuth();
      const { checkActionCode } = await import('firebase/auth');
      const info = await checkActionCode(auth, code);
      setEmail(info.data.email || '');
      setState('ready');
    } catch (error) {
      console.warn('Verify email: check failed', error?.code);
      setState(failedState(error, code));
    }
  }, []);

  useEffect(() => {
    // window.location rather than useSearchParams: this page has no server-side data
    const params = new URLSearchParams(window.location.search);
    let code = params.get('oobCode');
    if (code) {
      // Take the one-time code out of the address bar, so it isn't in the URL that analytics
      // see or in the Referer of the next page. Kept for this tab, so a reload still works.
      window.history.replaceState(window.history.state, '', window.location.pathname);
      try { sessionStorage.setItem(CODE_KEY, code); } catch { /* storage blocked: reload can't find the link */ }
    } else {
      try { code = sessionStorage.getItem(CODE_KEY); } catch { /* storage blocked */ }
    }
    if (!code || (params.get('mode') && params.get('mode') !== 'verifyEmail')) {
      setState('invalid');
      return;
    }
    setOobCode(code);
    check(code);
  }, [check]);

  const verify = async () => {
    setState('verifying');
    try {
      const { auth } = await getFirebaseAuth();
      const { applyActionCode } = await import('firebase/auth');
      await applyActionCode(auth, oobCode);
      try {
        localStorage.setItem(USED_CODE_KEY, oobCode);
        sessionStorage.removeItem(CODE_KEY);
      } catch { /* storage blocked */ }
      setState('verified');
    } catch (error) {
      console.warn('Verify email: apply failed', error?.code);
      setState(failedState(error, oobCode));
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', bgcolor: 'background.default' }}>
      <Header />
      <Container component="main" id="main" maxWidth="sm" sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', py: { xs: 4, md: 8 } }}>
        <Paper
          variant="outlined"
          sx={{ width: '100%', borderRadius: 4, px: { xs: 3, sm: 5 }, py: { xs: 4, sm: 6 }, textAlign: 'center' }}
        >
          <Content state={state} email={email} onVerify={verify} onRetry={() => check(oobCode)} />
        </Paper>
      </Container>
      <Footer />
    </Box>
  );
}

const PROBLEMS = {
  expired: {
    title: 'This link has expired',
    text: <>Open the ccreward app and tap <strong>Resend Email</strong> to get a new link.</>,
  },
  invalid: {
    title: "This link can't be used any more",
    text: (
      <>
        Verification links work once. If you&apos;ve already confirmed your email, you&apos;re all set.
        Otherwise, open the ccreward app and tap <strong>Resend Email</strong> to get a new link.
      </>
    ),
  },
  failed: {
    title: "We couldn't check your link",
    text: 'Your link may still be fine. Check your connection and try again.',
    canRetry: true,
  },
};

/** Only on phones: that's where the app is. The words beside it say what to do if nothing opens. */
function OpenAppButton() {
  if (!usePhone()) return null;
  return (
    <Button variant="contained" href="ccreward://" sx={{ mt: 3 }}>
      Open the app
    </Button>
  );
}

function Content({ state, email, onVerify, onRetry }) {
  if (state === 'checking') {
    return <CircularProgress size={32} sx={{ my: 4 }} aria-label="Checking your link" />;
  }

  if (state === 'verified' || state === 'used') {
    return (
      <>
        <CheckCircleRoundedIcon color="success" sx={{ fontSize: 56, mb: 2 }} />
        <Typography variant="h5" component="h1" sx={{ fontWeight: 700, mb: 1.5 }}>
          {state === 'used' ? 'Email already verified' : 'Email verified'}
        </Typography>
        <Typography sx={{ color: 'text.secondary' }}>
          {email ? <><strong>{email}</strong> is confirmed. </> : 'Your email is confirmed. '}
          Go back to the ccreward app and tap <strong>I&apos;ve Verified</strong> to continue.
        </Typography>
        <OpenAppButton />
      </>
    );
  }

  const problem = PROBLEMS[state];
  if (problem) {
    return (
      <>
        <ErrorOutlineRoundedIcon color="warning" sx={{ fontSize: 56, mb: 2 }} />
        <Typography variant="h5" component="h1" sx={{ fontWeight: 700, mb: 1.5 }}>
          {problem.title}
        </Typography>
        <Typography sx={{ color: 'text.secondary' }}>
          {problem.text}
        </Typography>
        {problem.canRetry && (
          <Button variant="contained" onClick={onRetry} sx={{ mt: 3, borderRadius: 2.5, textTransform: 'none' }}>
            Try again
          </Button>
        )}
        {!problem.canRetry && <OpenAppButton />}
      </>
    );
  }

  return (
    <>
      <MarkEmailReadRoundedIcon color="primary" sx={{ fontSize: 56, mb: 2 }} />
      <Typography variant="h5" component="h1" sx={{ fontWeight: 700, mb: 1.5 }}>
        Confirm your email
      </Typography>
      <Typography sx={{ color: 'text.secondary', mb: 4 }}>
        {email ? <>Confirm that <strong>{email}</strong> is your email address</> : 'Confirm your email address'} to
        finish setting up your ccreward account.
      </Typography>
      <Button
        variant="contained"
        size="large"
        onClick={onVerify}
        disabled={state === 'verifying'}
        sx={{ borderRadius: 2.5, px: 5, py: 1.5, textTransform: 'none', fontWeight: 600, fontSize: '1rem' }}
      >
        {state === 'verifying' ? <CircularProgress size={22} color="inherit" /> : 'Verify email'}
      </Button>
    </>
  );
}

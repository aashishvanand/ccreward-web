'use client';

import { useState } from 'react';
import { Paper, Stack, Typography } from '@mui/material';
import { useAuth } from '@/core/providers/AuthContext';
import useUsageLimit from '@/core/hooks/useUsageLimit';
import SignInButtons from './SignInButtons';

/**
 * Shown above a form to signed-out visitors (Figma: Auth / Why sign in), so they learn
 * before they type that results need an account, why, and what the free account gets.
 * The free limit is a number only when the server has sent one; otherwise no number.
 */
const SignInGate = ({ action, feature, sx }) => {
  const { user, loading, signInWithGoogle, signInWithApple } = useAuth();
  const { limit, unitName } = useUsageLimit(feature);
  const [isSigningIn, setIsSigningIn] = useState(false);

  if (loading || user) return null;

  const signIn = (method) => async () => {
    setIsSigningIn(true);
    try {
      await method();
    } catch (error) {
      console.error('Sign-in failed:', error);
    } finally {
      setIsSigningIn(false);
    }
  };

  let limitLine = null;
  if (feature) {
    limitLine = limit !== null
      ? `A free account gets ${limit} ${unitName} a day.`
      : `A free account gets a set number of ${unitName} each day.`;
  }

  return (
    <Paper
      variant="outlined"
      sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2, borderColor: 'primary.main', ...sx }}
    >
      <Stack spacing={1.5}>
        <Typography variant="h6" component="h2" sx={{ fontWeight: 600 }}>
          Sign in to {action}
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Signing in keeps your cards in sync with the ccreward app, and it stops bots from
          copying our reward data.{limitLine ? ` ${limitLine}` : ''}
        </Typography>
        <SignInButtons
          onGoogleSignIn={signIn(signInWithGoogle)}
          onAppleSignIn={signIn(signInWithApple)}
          isLoading={isSigningIn}
          direction={{ xs: 'column', sm: 'row' }}
          fullWidth={false}
          size="medium"
        />
      </Stack>
    </Paper>
  );
};

export default SignInGate;

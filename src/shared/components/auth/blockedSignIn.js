import { createContext } from 'react';

/**
 * Why the last sign-in failed (refused by the server, window closed, no connection…), provided by
 * AuthProvider. AuthProvider shows the reason in a Snackbar. An open SignInDialog traps focus, so it registers
 * itself with trackDialog() and shows the reason inside the dialog instead.
 */
export const BlockedSignInContext = createContext({
  message: null,
  severity: 'error',
  details: null,
  clear: () => {},
  trackDialog: () => () => {},
});

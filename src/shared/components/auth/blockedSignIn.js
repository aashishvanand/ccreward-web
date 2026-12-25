import { createContext } from 'react';

/**
 * Why the server refused the last sign-in, provided by AuthProvider.
 * AuthProvider shows the reason in a Snackbar. An open SignInDialog traps focus, so it registers
 * itself with trackDialog() and shows the reason inside the dialog instead.
 */
export const BlockedSignInContext = createContext({
  message: null,
  clear: () => {},
  trackDialog: () => () => {},
});

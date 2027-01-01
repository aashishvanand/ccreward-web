'use client';
import { use, useEffect } from 'react';
import {
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  Button,
} from '@mui/material';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import CopyDetailsButton from '@/shared/components/ui/CopyDetailsButton';
import EmailSignInNote from './EmailSignInNote';
import SignInButtons from './SignInButtons';
import { BlockedSignInContext } from './blockedSignIn';

/**
 * Reusable sign-in dialog.
 *
 * Composition rules:
 * - Pass `icon` to show a decorative icon above the message (e.g. <CreditCardIcon />)
 * - Pass `onRetry` to show a "Try again" button, when `message` says the sign-in couldn't be checked
 * - Pass `onCancel` + `cancelLabel` to show a cancel button — omit both to hide it
 */
const SignInDialog = ({
  open,
  onClose,
  onGoogleSignIn,
  onAppleSignIn,
  title = 'Sign in to ccreward',
  message = 'Sign in to see your results. It keeps your cards in sync with the ccreward app.',
  icon = null,
  cancelLabel = 'Cancel',
  onCancel,
  onRetry,
  isLoading = false,
  PaperProps,
}) => {
  const handleCancel = onCancel || onClose;
  const { message: blockedMessage, severity, details, clear: clearBlocked, trackDialog } = use(BlockedSignInContext);

  useEffect(() => (open ? trackDialog() : undefined), [open, trackDialog]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      slotProps={{
        paper: PaperProps || { sx: { borderRadius: 3, maxWidth: 400 } }
      }}
    >
      <DialogTitle sx={{ fontWeight: 700, textAlign: 'center', pt: icon ? 4 : 3 }}>
        {title}
      </DialogTitle>
      <DialogContent sx={{ textAlign: 'center', pb: 2 }}>
        {icon && (
          <div style={{ marginBottom: 16 }}>{icon}</div>
        )}
        <Typography sx={{ color: "text.secondary" }}>
          {message}
        </Typography>
        {onRetry && <Button onClick={onRetry} sx={{ mt: 1 }}>Try again</Button>}
        {blockedMessage && (
          <Alert severity={severity} onClose={clearBlocked} sx={{ mt: 2, textAlign: 'left' }}>
            {blockedMessage}
            {details && <div><CopyDetailsButton details={details} inline /></div>}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1, flexDirection: 'column', gap: 1 }}>
        <SignInButtons
          onGoogleSignIn={onGoogleSignIn}
          onAppleSignIn={onAppleSignIn}
          isLoading={isLoading}
          fullWidth
          size="large"
        />
        <EmailSignInNote sx={{ textAlign: 'center', mt: 1 }} />
        {onCancel ? (
          <Button
            fullWidth
            onClick={handleCancel}
            sx={{ color: 'text.secondary', mt: 0.5 }}
          >
            {cancelLabel}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
};

export default SignInDialog;

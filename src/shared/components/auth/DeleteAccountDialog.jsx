'use client';
import PropTypes from 'prop-types';
import { useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';
import { useAuth } from '@/core/providers/AuthContext';
import CopyDetailsButton from '@/shared/components/ui/CopyDetailsButton';
import { signInProblem } from '@/core/utils/authErrors';

const deleteErrorMessage = (error) => (error?.code === 'auth/network-request-failed'
  ? "We couldn't reach the server, so your account wasn't deleted. Check your connection and try again."
  : "We couldn't delete your account. Please try again. If it keeps happening, email support@ccreward.app.");

/**
 * Confirms deleting the account (Figma: Account / Delete account). Firebase refuses when the last
 * sign-in is too old, so the dialog then asks for a new sign-in and a second confirmation.
 * uid: the account it was opened for, the only one it may delete.
 */
const DeleteAccountDialog = ({ uid, open, onClose, onDeleted }) => {
  const { deleteAccount, reauthenticate } = useAuth();
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null); // { message, severity, details }

  const reset = () => {
    setNeedsSignIn(false);
    setNotice(null);
  };

  const handleClose = () => {
    // A deletion already sent can't be called back, so don't look as if it was
    if (!busy) onClose();
  };

  const handleDelete = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await deleteAccount(uid);
      onDeleted();
    } catch (error) {
      if (error?.code === 'auth/requires-recent-login') setNeedsSignIn(true);
      else setNotice({ message: deleteErrorMessage(error), severity: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const handleSignInAgain = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await reauthenticate(uid);
      setNeedsSignIn(false);
      setNotice({ message: "Thanks, you're signed in again. You can now delete your account.", severity: 'success' });
    } catch (error) {
      setNotice(signInProblem(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      aria-labelledby="delete-account-title"
      maxWidth="xs"
      fullWidth
      slotProps={{ paper: { sx: { borderRadius: 3 } }, transition: { onExited: reset } }}
    >
      <DialogTitle id="delete-account-title" sx={{ fontWeight: 700 }}>
        {needsSignIn ? 'Sign in again to delete your account' : 'Delete your account?'}
      </DialogTitle>
      <DialogContent>
        <Typography sx={{ color: 'text.secondary' }}>
          {needsSignIn
            ? 'For your safety, deleting your account needs a recent sign-in. Sign in again, then confirm the deletion.'
            : "Deleting removes your account and the cards you saved. This can't be undone. Premium bought in the app is managed in the App Store or Google Play and is not cancelled here."}
        </Typography>
        {notice && (
          <Alert severity={notice.severity} sx={{ mt: 2 }}>
            {notice.message}
            {notice.details && <div><CopyDetailsButton details={notice.details} inline /></div>}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={handleClose} disabled={busy}>Cancel</Button>
        {needsSignIn ? (
          <Button variant="contained" onClick={handleSignInAgain} disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in again'}
          </Button>
        ) : (
          <Button variant="contained" color="error" onClick={handleDelete} disabled={busy}>
            {busy ? 'Deleting…' : 'Delete account'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

DeleteAccountDialog.propTypes = {
  uid: PropTypes.string,
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onDeleted: PropTypes.func.isRequired,
};

export default DeleteAccountDialog;

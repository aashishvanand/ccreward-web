import { Link, Typography } from '@mui/material';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/core/utils/deviceUtils';

/** For people who joined in an app with an emailed link, which the website doesn't offer (#269). */
const EmailSignInNote = ({ sx }) => (
  <Typography variant="body2" sx={{ color: 'text.secondary', ...sx }}>
    Do you sign in with an email link? That only works in the ccreward app for{' '}
    <Link href={APP_STORE_URL} target="_blank" rel="noopener">iPhone</Link> or{' '}
    <Link href={PLAY_STORE_URL} target="_blank" rel="noopener">Android</Link>.
  </Typography>
);

export default EmailSignInNote;

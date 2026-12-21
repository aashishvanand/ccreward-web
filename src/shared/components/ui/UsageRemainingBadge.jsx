'use client';

import { Chip } from '@mui/material';
import {
  ErrorOutlined as ErrorIcon,
  LocalFireDepartment as FlameIcon,
} from '@mui/icons-material';

/**
 * Badge showing "{left} of {limit} left today".
 *
 * - Hidden until the server has sent a limit (no typed-in numbers)
 * - Red with exclamation icon when 0 left
 * - Orange with flame icon when a fifth or less is left
 * - Default color otherwise
 */
const UsageRemainingBadge = ({ remaining, limit }) => {
  if (limit === null || limit === undefined || remaining === null || remaining === undefined) {
    return null;
  }

  const isExhausted = remaining <= 0;
  const lowAt = Math.max(1, Math.ceil(limit * 0.2));
  const isLow = remaining > 0 && remaining <= lowAt;

  const color = isExhausted ? 'error' : isLow ? 'warning' : 'default';

  const icon = isExhausted ? (
    <ErrorIcon fontSize="small" />
  ) : isLow ? (
    <FlameIcon fontSize="small" />
  ) : null;

  const label = `${remaining} of ${limit} left today`;

  return (
    <Chip
      icon={icon}
      label={label}
      color={color}
      variant="outlined"
      size="small"
      sx={{ fontWeight: 500 }}
    />
  );
};

export default UsageRemainingBadge;

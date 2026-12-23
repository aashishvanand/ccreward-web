"use client";

import { useCallback, useState } from "react";
import { Box } from "@mui/material";
import CreditCardIcon from "@mui/icons-material/CreditCard";

/** Generic card shown in place of card art that is missing or failed to load. Fills its parent. */
export const CardArtPlaceholder = ({ label, compact = false, sx }) => (
  <Box
    role="img"
    aria-label={label}
    sx={{
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 1,
      p: compact ? 0 : 2,
      textAlign: "center",
      fontSize: "0.875rem",
      fontWeight: 600,
      color: "#fff",
      background: "linear-gradient(135deg, #334155 0%, #0F172A 100%)",
      ...sx,
    }}
  >
    <CreditCardIcon aria-hidden="true" sx={{ fontSize: compact ? 20 : 40, opacity: 0.8 }} />
    {!compact && label}
  </Box>
);

/**
 * Card art image that turns into CardArtPlaceholder when it fails to load.
 * component: "img" (default) or next/image. placeholderProps: props for the placeholder.
 */
const CardArt = ({ component: Component = "img", src, alt, placeholderProps, ...props }) => {
  const [failedSrc, setFailedSrc] = useState(null);

  // A server-rendered image can fail before React attaches onError
  const checkFailed = useCallback((img) => {
    if (img?.complete && img.naturalWidth === 0 && img.getAttribute("src")) setFailedSrc(src);
  }, [src]);

  if (!src || failedSrc === src) return <CardArtPlaceholder label={alt} {...placeholderProps} />;
  return <Component ref={checkFailed} src={src} alt={alt} onError={() => setFailedSrc(src)} {...props} />;
};

export default CardArt;

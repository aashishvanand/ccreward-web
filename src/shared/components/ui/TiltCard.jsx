"use client";

import { useRef, useState } from "react";
import { m, useMotionValue, useSpring, useTransform } from "framer-motion";
import { Box, useMediaQuery } from "@mui/material";
import { buildCloudflareImageUrl } from "@/core/utils/cloudflareImages";
import CardArt from "./CardArt";

const TiltCard = ({ 
  src, 
  alt, 
  orientation = "horizontal",
  width,
  height,
  children,
  // Cloudflare Images variant to request. w=400 (~77 KB vs 113 KB for
  // public) is plenty for the sizes TiltCard renders at; pass "public"
  // if a caller ever displays card art larger than ~400px.
  variant = "w=400",
  // Image loading hints: pass fetchPriority="high" for the page's LCP image
  // and loading="lazy" for images below the fold.
  loading,
  fetchPriority,
  ...props 
}) => { 
  const ref = useRef(null);
  const [isHovered, setIsHovered] = useState(false);
  const prefersReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  const x = useMotionValue(0);
  const y = useMotionValue(0);

  // Smoother spring: higher damping (22 vs 15) reduces oscillation
  const mouseX = useSpring(x, { stiffness: 150, damping: 22 });
  const mouseY = useSpring(y, { stiffness: 150, damping: 22 });

  const rotateX = useTransform(mouseY, [-0.5, 0.5], ["15deg", "-15deg"]);
  const rotateY = useTransform(mouseX, [-0.5, 0.5], ["-15deg", "15deg"]);

  // ISO/IEC 7810 ID-1 card ratio (85.60 x 53.98 mm)
  const aspectRatio = 1.586;
  const cardRatio = orientation === 'vertical' ? 1 / aspectRatio : aspectRatio;

  // The frame reserves layout space; the card inside is sized to its exact
  // aspect ratio so tilt, scale, shadow and shine follow the card's edges.
  // - height given: frame matches the card, shrinking to fit narrow screens.
  // - width given: frame matches the card's orientation too, so vertical
  //   cards fill the column at portrait height instead of sitting small
  //   inside a landscape box. Masonry stacks the mixed heights naturally.
  const frameSx = {
    width: height ? `${Math.round(height * cardRatio)}px` : width || '100%',
    aspectRatio: `${cardRatio}`,
  };

  // Helper to resolve image source
  const resolveSrc = (imageSrc) => {
      if (!imageSrc) return '';
      if (imageSrc.startsWith('http') || imageSrc.startsWith('/')) return imageSrc;
      return buildCloudflareImageUrl(imageSrc, variant);
  };

  const finalSrc = resolveSrc(src);

  // Intrinsic dimensions of the requested variant (width 400, height from
  // the card's aspect ratio). CSS still sizes the rendered box.
  const intrinsicHeight = Math.round(400 / cardRatio);

  const handleMouseMove = (e) => {
    if (prefersReducedMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    const mouseXFromCenter = e.clientX - rect.left - w / 2;
    const mouseYFromCenter = e.clientY - rect.top - h / 2;
    x.set(mouseXFromCenter / w);
    y.set(mouseYFromCenter / h);
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
    setIsHovered(false);
  };

  return (
    <Box
        sx={{
            perspective: prefersReducedMotion ? 'none' : 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            maxWidth: '100%',
            ...frameSx,
            ...props.sx
        }}
    >
        <m.div
            ref={ref}
            onMouseMove={handleMouseMove}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            style={{
                rotateX: prefersReducedMotion ? 0 : rotateX,
                rotateY: prefersReducedMotion ? 0 : rotateY,
                transformStyle: "preserve-3d",
                height: "100%",
                aspectRatio: `${cardRatio}`,
                maxWidth: "100%",
                cursor: "pointer",
            }}
            whileHover={prefersReducedMotion ? {} : { scale: 1.05 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
        >
            <Box
                sx={{
                    position: "relative",
                    borderRadius: "16px",
                    overflow: "hidden",
                    // Lighter default shadow; deepens on hover
                    boxShadow: isHovered
                        ? "0 25px 50px -12px rgba(0, 0, 0, 0.45), 0 12px 24px -8px rgba(0, 0, 0, 0.2)"
                        : "0 10px 30px -8px rgba(0, 0, 0, 0.3)",
                    transition: "box-shadow 0.3s ease",
                    width: "100%",
                    height: "100%",
                    display: 'flex',
                }}
            >
                {finalSrc && (
                   <CardArt
                       src={finalSrc}
                       alt={alt || "Card Image"}
                       width={400}
                       height={intrinsicHeight}
                       loading={loading}
                       fetchPriority={fetchPriority}
                       decoding={loading === "lazy" ? "async" : undefined}
                       style={{
                           height: '100%',
                           width: '100%',
                           objectFit: 'cover',
                           borderRadius: "16px",
                           position: 'relative',
                           zIndex: 10
                       }}
                   />
                )}
                
                {children && (
                  <Box sx={{ position: 'relative', zIndex: 11, height: '100%', width: '100%' }}>
                    {children}
                  </Box>
                )}
                
                {/* Shimmer Overlay - only animates on hover */}
                <Box
                    sx={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.18) 45%, rgba(255,255,255,0.18) 55%, transparent 70%)',
                        zIndex: 20,
                        transform: isHovered ? undefined : 'translateX(-150%) skewX(-15deg)',
                        animation: isHovered && !prefersReducedMotion
                            ? 'shimmer 1.8s ease-in-out'
                            : 'none',
                        pointerEvents: 'none',
                        '@keyframes shimmer': {
                            '0%': { transform: 'translateX(-150%) skewX(-15deg)' },
                            '100%': { transform: 'translateX(150%) skewX(-15deg)' },
                        }
                    }}
                />

                {/* Glossy reflection gradient */}
                 <Box
                    sx={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'linear-gradient(to bottom right, rgba(255,255,255,0.15), transparent, rgba(0,0,0,0.08))',
                        zIndex: 20,
                        borderRadius: "16px",
                         pointerEvents: 'none',
                    }}
                 />

            </Box>
        </m.div>
    </Box>
  );
};

export default TiltCard;

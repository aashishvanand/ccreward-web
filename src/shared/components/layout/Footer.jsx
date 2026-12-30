"use client";

import {
  Box,
  Container,
  Typography,
  Link,
  Stack,
  IconButton,
  Divider,
  GlobalStyles,
} from "@mui/material";
import { Twitter, Instagram, Reddit, Telegram } from "@mui/icons-material";
import { m } from "framer-motion";
import { useState } from "react";
import dynamic from "next/dynamic";
import { useAuth } from "@/core/providers/AuthContext";
import { useRegion, REGIONS } from "@/core/providers/RegionContext";
import { resetAnalyticsConsent } from "@/core/services/consent";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/core/utils/deviceUtils";
import NextLink from "@/shared/components/NextLink";
import BrandLogo from "./BrandLogo";

// Only loaded when a signed-in user opens it
const AppFeedbackDialog = dynamic(() => import("../ui/AppFeedbackDialog"), { ssr: false });

// Animation variants
const footerVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      staggerChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 300,
      damping: 20,
    },
  },
};

const socialIconVariants = {
  hidden: { opacity: 0, scale: 0 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 500,
      damping: 15,
    },
  },
  hover: {
    y: -5,
    scale: 1.2,
    transition: {
      type: "spring",
      stiffness: 400,
      damping: 10,
    },
  },
  tap: { scale: 0.9 },
};

const SOCIAL_LINKS = [
  { href: "https://x.com/ccrewardapp", label: "Follow ccreward on X (Twitter)", Icon: Twitter },
  { href: "https://www.instagram.com/ccrewardapp/", label: "Follow ccreward on Instagram", Icon: Instagram },
  { href: "https://www.reddit.com/r/ccreward/", label: "Join ccreward on Reddit", Icon: Reddit },
  { href: "https://t.me/ccrewardapp", label: "Join ccreward on Telegram", Icon: Telegram },
];

const TOOL_LINKS = [
  { href: "/calculator", label: "Reward Calculator" },
  { href: "/best-card", label: "Best Card" },
  { href: "/spend-simulator", label: "Spend Simulator" },
  { href: "/transfer-calculator", label: "Transfer Calculator" },
  { href: "/mcc-lookup", label: "MCC Lookup" },
  { href: "/mcp", label: "MCP for AI apps" },
  { href: "/tools", label: "About the tools" },
];

// Straight to the visitor's region, so the footer never goes through a redirect
const exploreLinks = (region) => [
  { href: `/${region}/top-cards`, label: "Top cards" },
  { href: `/${region}/howto`, label: "How-to guides" },
  { href: "/faq", label: "FAQs" },
  { href: "/support", label: "Support" },
];

const LEGAL_LINKS = [
  { href: "/terms", label: "Terms of Service" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/accessibility", label: "Accessibility" },
  { href: "/security", label: "Security" },
];

const APP_LINKS = [
  { href: APP_STORE_URL, label: "App Store" },
  { href: PLAY_STORE_URL, label: "Google Play" },
];

const linkSx = {
  width: "fit-content",
  typography: "body2",
  color: "text.secondary",
  textDecoration: "none",
  transition: "color 0.2s ease",
  "&:hover": { color: "primary.main" },
};

const buttonLinkSx = {
  p: 0,
  textAlign: "left",
  verticalAlign: "baseline",
};

/** A titled list of links. children: extra items after them. */
const LinkColumn = ({ title, links, external = false, children }) => (
  <m.nav variants={itemVariants} aria-label={title}>
    <Typography variant="subtitle1" component="p" sx={{ mb: 1 }}>
      {title}
    </Typography>
    <Stack spacing={1}>
      {links.map(({ href, label }) => (
        <Link
          key={href}
          component={external ? "a" : NextLink}
          href={href}
          sx={linkSx}
          {...(external && { target: "_blank", rel: "noopener noreferrer" })}
        >
          {label}
        </Link>
      ))}
      {children}
    </Stack>
  </m.nav>
);

function Footer() {
  const { user } = useAuth();
  const { region } = useRegion();
  // India until the region is known
  const regionPath = REGIONS[region] ? region.toLowerCase() : "in";
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  return (
    <m.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.3 }}
      variants={footerVariants}
    >
      <Box
        component="footer"
        sx={{
          pt: { xs: 5, md: 6 },
          pb: 4,
          px: 2,
          mt: "auto",
          backgroundColor: "background.paper",
          borderTop: 1,
          borderColor: "divider",
        }}
      >
        <Container maxWidth="lg">
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr 1fr",
                sm: "repeat(4, minmax(0, 1fr))",
                md: "minmax(0, 1.8fr) repeat(4, minmax(0, 1fr))",
              },
              columnGap: { xs: 3, md: 4 },
              rowGap: 4,
              pb: 4,
            }}
          >
            {/* Brand + social */}
            <Box sx={{ gridColumn: { xs: "1 / -1", md: "auto" } }}>
            <m.div variants={itemVariants}>
              <Box sx={{ mb: 1 }}>
                <BrandLogo component="p" />
              </Box>
              <Typography
                variant="body2"
                sx={{ color: "text.secondary", maxWidth: 360, mb: 2 }}
              >
                Calculate rewards on every spend and find the Best Card for
                each purchase.
              </Typography>
              <Box
                sx={{ display: "flex", alignItems: "center", gap: 0.5, ml: -1 }}
                aria-label="Follow ccreward"
                role="group"
              >
                {SOCIAL_LINKS.map(({ href, label, Icon }) => (
                  <m.div
                    key={href}
                    variants={socialIconVariants}
                    whileHover="hover"
                    whileTap="tap"
                  >
                    <IconButton
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      size="small"
                      color="inherit"
                      aria-label={label}
                    >
                      <Icon aria-hidden="true" fontSize="small" />
                    </IconButton>
                  </m.div>
                ))}
              </Box>
            </m.div>
            </Box>

            <LinkColumn title="Tools" links={TOOL_LINKS} />
            <LinkColumn title="Explore" links={exploreLinks(regionPath)} />
            <LinkColumn title="Legal" links={LEGAL_LINKS}>
              <Link
                component="button"
                type="button"
                onClick={() => {
                  // Clears the stored analytics choice and reloads, so
                  // the consent notice reappears for a fresh decision.
                  resetAnalyticsConsent();
                  window.location.reload();
                }}
                sx={{ ...linkSx, ...buttonLinkSx }}
              >
                Analytics choices
              </Link>
            </LinkColumn>
            <LinkColumn title="Apps" links={APP_LINKS} external>
              {user && (
                <Link
                  component="button"
                  type="button"
                  onClick={() => setFeedbackOpen(true)}
                  sx={{ ...linkSx, ...buttonLinkSx }}
                >
                  Send feedback
                </Link>
              )}
            </LinkColumn>
          </Box>

          <Divider />

          <m.div variants={itemVariants}>
            <Box
              sx={{
                display: "flex",
                flexDirection: { xs: "column", sm: "row" },
                justifyContent: "space-between",
                alignItems: { xs: "flex-start", sm: "center" },
                gap: 1,
                pt: 3,
              }}
            >
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                © {new Date().getFullYear()} ccreward. All rights reserved.
              </Typography>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>
                Made with{" "}
                <Box
                  component="span"
                  sx={{
                    display: "inline-block",
                    color: "error.main",
                    animation: "heartbeat 1.5s infinite",
                    "@media (prefers-reduced-motion: reduce)": { animation: "none" },
                  }}
                >
                  ❤️
                </Box>{" "}
                for credit card enthusiasts
              </Typography>
            </Box>
            <Typography
              variant="caption"
              component="p"
              sx={{ color: "text.secondary", mt: 2 }}
            >
              ccreward is an independent tool and is not affiliated with,
              endorsed by, or sponsored by any bank or card issuer. Bank names,
              logos and card images are trademarks or copyrights of their
              respective owners and are used only for identification.
            </Typography>
          </m.div>
        </Container>
      </Box>
      {/* Add keyframes for heartbeat animation */}
      <GlobalStyles
        styles={{
          "@keyframes heartbeat": {
            "0%": { transform: "scale(1)" },
            "15%": { transform: "scale(1.25)" },
            "30%": { transform: "scale(1)" },
            "45%": { transform: "scale(1.25)" },
            "60%": { transform: "scale(1)" },
          },
        }}
      />
      {feedbackOpen && <AppFeedbackDialog open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />}
    </m.div>
  );
}

export default Footer;

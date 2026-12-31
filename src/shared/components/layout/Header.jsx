"use client";

import React, { useState, useEffect } from "react";
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  IconButton,
  Box,
  useTheme,
  useMediaQuery,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Tooltip,
  Badge,
  Avatar,
  Chip,
  Divider,
  Snackbar,
} from "@mui/material";
import {
  Menu as MenuIcon,
  Home as HomeIcon,
  Calculate as CalculateIcon,
  CreditCard,
  Stars as StarsIcon,
  Logout as LogoutIcon,
  LightMode as LightModeIcon,
  DarkMode as DarkModeIcon,
  BrightnessAuto as BrightnessAutoIcon,
  SwapHoriz as SwapHorizIcon,
  Search as SearchIcon,
  Delete as DeleteIcon,
  Person as PersonIcon,
  Terminal as TerminalIcon,
  PieChart as PieChartIcon,
  Telegram as TelegramIcon,
  Apps as AppsIcon,
} from "@mui/icons-material";
import Link from "@/shared/components/NextLink";
import { useRouter, usePathname } from "next/navigation";
import { m } from "framer-motion";
import { useAuth } from "@/core/providers/AuthContext";
import { GoogleIcon, AppleIcon } from "@/shared/components/auth/SignInButtons";
import { useAppTheme } from "@/core/providers/ThemeRegistry";
import { useRegion } from "@/core/providers/RegionContext";
import { getUserCardsShared } from "@/core/services/userCards";
import { stopWaitingForOthers, waitForTelegramBot } from "@/core/services/telegramConnect";
import { onCardUpdate, onTelegramBotConnected } from "@/core/utils/events";
import { detectDevice } from "@/core/utils/deviceUtils";
import { REGION_SLUGS } from "@/core/config/regions";
import { TELEGRAM_BOT_LOGIN_URL } from "@/core/utils/telegramBot";
import { usePremiumStatus } from "@/core/hooks/usePremiumStatus";
import { useTelegramBot } from "@/shared/components/connectedApps/useTelegramBot";
import DisconnectAppDialog from "@/shared/components/connectedApps/DisconnectAppDialog";
import DeleteAccountDialog from "@/shared/components/auth/DeleteAccountDialog";
import AppBanner from "./AppBanner";
import BrandLogo from "./BrandLogo";
import CardSearch from "./CardSearch";
import PremiumMenuItem from "./PremiumMenuItem";
import RegionSelector from "./RegionSelector";

// Card-coloured bar with a hairline under it, from the theme's own colours in both modes
const headerSx = {
  backgroundColor: "background.paper",
  color: "text.primary",
  borderBottom: 1,
  borderColor: "divider",
};

const themeToggleSx = {
  color: "text.secondary",
  "&:hover": { transform: "rotate(180deg)" },
  transition: "background-color 0.3s ease-in-out, transform 0.3s ease-in-out",
  "@media (prefers-reduced-motion: reduce)": { transition: "background-color 0.3s ease-in-out" },
};

// The page you're on: Figma's pale blue pill. Dark mode uses the lighter blue, to stay readable.
const activeNavSx = (theme) => ({
  color: theme.vars.palette.primary.main,
  backgroundColor: `rgba(${theme.vars.palette.info.mainChannel} / 0.1)`,
  ...theme.applyStyles("dark", { color: theme.vars.palette.primary.light }),
});

const headerVariants = {
  hidden: { opacity: 0, y: -20 },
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

const logoVariants = {
  hidden: { opacity: 0, scale: 0.8 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      type: "spring",
      stiffness: 400,
      damping: 20,
    },
  },
  hover: {
    scale: 1.1,
    transition: {
      type: "spring",
      stiffness: 400,
      damping: 8,
    },
  },
  tap: { scale: 0.95 },
};

// Signed in, the names and buttons need about 1310px, plus room for a scrollbar
const COMPACT_NAV_BELOW = 1360;

function Header() {
  const hideNavigation = false;
  const { mode, toggleTheme } = useAppTheme();
  const { region } = useRegion();
  const { user, logout, isAuthenticated, signInWithGoogle, signInWithApple } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || "/";
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("lg"));
  // Below this the names don't fit on one line, so show icons only (the tooltips name them)
  const isCompactNav = useMediaQuery(theme.breakpoints.down(COMPACT_NAV_BELOW));
  const [deviceInfo, setDeviceInfo] = useState({
    isMobile: false,
    isAndroid: false,
    isIOS: false,
    isTablet: false,
  });
  const [anchorEl, setAnchorEl] = useState(null);
  const [mobileAnchorEl, setMobileAnchorEl] = useState(null);
  const [signInAnchorEl, setSignInAnchorEl] = useState(null);
  const [cardCount, setCardCount] = useState(0);
  const telegramBot = useTelegramBot(user?.uid, Boolean(anchorEl || mobileAnchorEl));
  const premium = usePremiumStatus(user?.uid, Boolean(anchorEl || mobileAnchorEl));
  const [botToDisconnect, setBotToDisconnect] = useState(null); // { uid, grants }
  const [accountToDelete, setAccountToDelete] = useState(null); // uid
  const [botNotice, setBotNotice] = useState({ open: false, message: "" });
  const showBotNotice = (message) => setBotNotice({ open: true, message });

  // Theme cycle: light → dark → system. Labels and icons describe the next mode.
  const nextTheme = { light: "dark", dark: "system", system: "light" }[mode] || "dark";
  const NextThemeIcon =
    nextTheme === "dark" ? DarkModeIcon : nextTheme === "system" ? BrightnessAutoIcon : LightModeIcon;
  const nextThemeLabel = nextTheme === "system" ? "system theme" : `${nextTheme} mode`;

  useEffect(() => stopWaitingForOthers(user?.uid), [user?.uid]);
  useEffect(
    () =>
      onTelegramBotConnected(({ uid }) => {
        if (uid === user?.uid) showBotNotice("Telegram bot connected");
      }),
    [user?.uid]
  );

  useEffect(() => {
    setDeviceInfo(detectDevice());
  }, []);

  useEffect(() => {
    if (isAuthenticated() && user && region) {
      let cancelled = false;
      // Shared with LandingPage's sign-in check: concurrent callers get one
      // request, and the cache is dropped on every cardUpdate event.
      const updateCardCount = async () => {
        try {
          const userCards = await getUserCardsShared(user.uid, region);
          if (!cancelled) setCardCount(userCards.length);
        } catch (error) {
          console.error("Error fetching user cards:", error);
          if (!cancelled) setCardCount(0);
        }
      };

      updateCardCount();

      const unsubscribe = onCardUpdate(updateCardCount);
      return () => {
        cancelled = true;
        unsubscribe();
      };
    } else {
      setCardCount(0);
    }
  }, [isAuthenticated, user, region]);

  const handleMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleMobileMenuOpen = (event) => {
    setMobileAnchorEl(event.currentTarget);
  };

  const handleMobileMenuClose = () => {
    setMobileAnchorEl(null);
  };

  const handleLogout = async () => {
    try {
      await logout();
      setCardCount(0);
      router.push("/");
    } catch (error) {
      console.error("Logout error:", error);
    }
    handleMenuClose();
    handleMobileMenuClose();
  };

  const handleDeleteAccount = () => {
    setAccountToDelete(user.uid);
    handleMenuClose();
    handleMobileMenuClose();
  };

  const handleSignInMenuOpen = (event) => {
    setSignInAnchorEl(event.currentTarget);
  };

  const handleSignInMenuClose = () => {
    setSignInAnchorEl(null);
  };

  const handleGoogleLogin = async () => {
    try {
      handleSignInMenuClose();
      handleMenuClose();
      handleMobileMenuClose();
      await signInWithGoogle();
    } catch (error) {
      console.error("Login error:", error);
    }
  };

  const handleAppleLogin = async () => {
    try {
      handleSignInMenuClose();
      handleMenuClose();
      handleMobileMenuClose();
      await signInWithApple();
    } catch (error) {
      console.error("Login error:", error);
    }
  };

  const isActive = (path) => {
    if (path === "/") {
      return pathname === "/" || REGION_SLUGS.includes(pathname.slice(1));
    }
    return pathname.startsWith(path);
  };

  const navItems = [
    {
      label: "Home",
      path: "/",
      icon: HomeIcon,
      description: "Main dashboard",
    },
    {
      label: "Reward Calculator",
      path: "/calculator",
      icon: CalculateIcon,
      description: "Calculate rewards",
    },
    {
      label: "Transfer Calculator",
      path: "/transfer-calculator",
      icon: SwapHorizIcon,
      description: "Calculate point transfers",
    },
    {
      label: "MCC Lookup",
      path: "/mcc-lookup",
      icon: SearchIcon,
      description: "Lookup Merchant Category Codes",
    },
    ...(isAuthenticated()
      ? [
          {
            label: "My Cards",
            path: "/my-cards",
            icon: CreditCard,
            badge: cardCount,
            description: "Manage your cards",
          },
        ]
      : []),
    {
      label: "Best Card",
      path: "/best-card",
      icon: StarsIcon,
      description: "Best card for a spend",
    },
    {
      label: "Spend Simulator",
      path: "/spend-simulator",
      icon: PieChartIcon,
      description: "Plan a month of spending",
    },
    {
      label: "MCP",
      path: "/mcp",
      icon: TerminalIcon,
      description: "Connect ccreward to Claude Code & other MCP clients",
    },
  ];

  const renderNavItems = () => {
    return navItems.map((item) => {
      const Icon = item.icon;
      const active = isActive(item.path);
      const icon = item.badge ? (
        <Badge
          badgeContent={item.badge}
          color="secondary"
          max={99}
          anchorOrigin={{
            vertical: "top",
            horizontal: "right",
          }}
        >
          <Icon />
        </Badge>
      ) : (
        <Icon />
      );

      if (isCompactNav) {
        return (
          <Tooltip key={item.path} title={item.label} arrow placement="bottom">
            <IconButton
              component={Link}
              href={item.path}
              color="inherit"
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              sx={[{ color: "text.secondary" }, active && activeNavSx]}
            >
              {icon}
            </IconButton>
          </Tooltip>
        );
      }

      return (
        <Tooltip
          key={item.path}
          title={item.description}
          arrow
          placement="bottom"
        >
          <Button
            component={Link}
            href={item.path}
            color="inherit"
            aria-current={active ? "page" : undefined}
            sx={[
              {
                minWidth: 0,
                px: 1.5,
                py: 0.75,
                whiteSpace: "nowrap",
                typography: "subtitle2",
                color: "text.secondary",
                "&:hover": { backgroundColor: "action.hover", boxShadow: "none", transform: "none" },
              },
              active && activeNavSx,
            ]}
          >
            {item.label}
            {item.badge > 0 && (
              <Box
                component="span"
                sx={{
                  ml: 0.75,
                  px: 0.75,
                  borderRadius: 5,
                  typography: "caption",
                  fontWeight: 600,
                  color: "secondary.contrastText",
                  bgcolor: "secondary.main",
                }}
              >
                {item.badge > 99 ? "99+" : item.badge}
              </Box>
            )}
          </Button>
        </Tooltip>
      );
    });
  };

  const renderAccountSummary = () => (
    <ListSubheader
      key="account"
      role="presentation"
      disableSticky
      sx={{ px: 2, py: 1.5, display: "flex", alignItems: "center", lineHeight: "normal", color: "text.primary", bgcolor: "transparent" }}
    >
      <Avatar
        src={user?.photoURL}
        alt=""
        aria-hidden="true"
        sx={{ width: 40, height: 40, mr: 1.5 }}
      >
        {user?.displayName?.charAt(0) || <PersonIcon />}
      </Avatar>
      <Box sx={{ overflow: "hidden" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Typography variant="subtitle2" noWrap sx={{ fontWeight: 600 }}>
            {user?.displayName || "User"}
          </Typography>
          {premium && (
            <Chip
              label="Premium"
              size="small"
              color="success"
              variant="outlined"
              sx={(theme) => ({ flexShrink: 0, color: "success.dark", ...theme.applyStyles("dark", { color: "success.main" }) })}
            />
          )}
        </Box>
        <Typography variant="caption" noWrap sx={{ color: "text.secondary", display: "block" }}>
          {user?.email}
        </Typography>
      </Box>
    </ListSubheader>
  );

  // Menus only move focus between menu items (Tab closes them), so every action in a menu
  // is a MenuItem and a direct child of the list
  const renderSignInItems = () => [
    <MenuItem key="google" onClick={handleGoogleLogin} sx={{ py: 1.5, px: 2 }}>
      <ListItemIcon aria-hidden="true"><GoogleIcon /></ListItemIcon>
      <ListItemText primary="Sign in with Google" />
    </MenuItem>,
    <MenuItem key="apple" onClick={handleAppleLogin} sx={{ py: 1.5, px: 2 }}>
      <ListItemIcon aria-hidden="true" sx={{ color: "text.primary" }}><AppleIcon /></ListItemIcon>
      <ListItemText primary="Sign in with Apple" />
    </MenuItem>,
  ];

  const renderTelegramBotItem = () => {
    const { status, grants } = telegramBot;
    if (status === "unavailable") return null;
    const connected = status === "connected";
    const loading = status === "loading";
    const action = connected
      ? {
          onClick: () => {
            handleMenuClose();
            handleMobileMenuClose();
            setBotToDisconnect({ uid: user.uid, grants });
          },
        }
      : {
          component: "a",
          href: TELEGRAM_BOT_LOGIN_URL,
          target: "_blank",
          rel: "noopener noreferrer",
          onClick: () => {
            handleMenuClose();
            handleMobileMenuClose();
            waitForTelegramBot(user.uid);
          },
        };
    // If the check failed, the bot itself says whether they're signed in
    const [primary, secondary] = {
      loading: ["Telegram bot", "Checking…"],
      connected: ["Disconnect Telegram bot", "Connected"],
      disconnected: ["Connect Telegram bot", user?.email ? "Sign in there with this email" : "Sign in there"],
      error: ["Open Telegram bot", "Couldn’t check if it’s connected"],
    }[status];

    return (
      <MenuItem key="telegram-bot" disabled={loading} {...(loading ? {} : action)} sx={{ py: 1, px: 2 }}>
        <ListItemIcon>
          <TelegramIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText primary={primary} secondary={secondary} />
      </MenuItem>
    );
  };

  const renderAccountItems = () => [
    premium && (
      <PremiumMenuItem
        key="premium"
        subscription={premium}
        onClick={() => {
          handleMenuClose();
          handleMobileMenuClose();
        }}
      />
    ),
    renderTelegramBotItem(),
    <MenuItem
      key="connected-apps"
      component={Link}
      href="/connected-apps"
      onClick={() => {
        handleMenuClose();
        handleMobileMenuClose();
      }}
      sx={{ py: 1.5, px: 2 }}
    >
      <ListItemIcon>
        <AppsIcon fontSize="small" />
      </ListItemIcon>
      <ListItemText primary="Connected apps" />
    </MenuItem>,
    <MenuItem key="logout" onClick={handleLogout} sx={{ py: 1.5, px: 2 }}>
      <ListItemIcon>
        <LogoutIcon fontSize="small" />
      </ListItemIcon>
      <ListItemText primary="Logout" />
    </MenuItem>,
    <Divider key="danger-divider" component="li" />,
    <ListSubheader
      key="danger-label"
      role="presentation"
      disableSticky
      sx={{ px: 2, pt: 1, lineHeight: 1.5, fontSize: "0.75rem", fontWeight: 600, color: "error.main", bgcolor: "transparent" }}
    >
      DANGER ZONE
    </ListSubheader>,
    <MenuItem
      key="delete-account"
      onClick={handleDeleteAccount}
      sx={{
        py: 1.5,
        px: 2,
        color: "error.main",
        "&:hover": { backgroundColor: `rgba(${theme.vars.palette.error.mainChannel} / 0.04)` },
      }}
    >
      <ListItemIcon>
        <DeleteIcon fontSize="small" color="error" />
      </ListItemIcon>
      <ListItemText primary="Delete Account" />
    </MenuItem>,
  ];

  const renderMobileMenu = () => {
    return (
      <Menu
        anchorEl={mobileAnchorEl}
        open={Boolean(mobileAnchorEl)}
        onClose={handleMobileMenuClose}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              borderRadius: 2,
              minWidth: 200,
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.12)",
              backdropFilter: "blur(10px)",
            }
          }
        }}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
      >
        {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);

            return (
              <MenuItem
                key={item.path}
                component={Link}
                href={item.path}
                onClick={handleMobileMenuClose}
                sx={{
                  py: 1.5,
                  px: 2,
                  backgroundColor: active
                    ? `rgba(${theme.vars.palette.primary.mainChannel} / 0.08)`
                    : "transparent",
                  "&:hover": {
                    backgroundColor: `rgba(${theme.vars.palette.primary.mainChannel} / 0.04)`,
                  },
                }}
              >
                <ListItemIcon>
                  {item.badge ? (
                    <Badge badgeContent={item.badge} color="secondary" max={99}>
                      <Icon color={active ? "primary" : "inherit"} aria-hidden="true" />
                    </Badge>
                  ) : (
                    <Icon color={active ? "primary" : "inherit"} aria-hidden="true" />
                  )}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  slotProps={{
                    primary: {
                      fontWeight: active ? 600 : 400,
                      color: active ? "primary.main" : "text.primary",
                    }
                  }}
                />
              </MenuItem>
            );
          })}
        <Divider component="li" />
        <MenuItem onClick={toggleTheme} sx={{ py: 1.5, px: 2 }}>
          <ListItemIcon>
            <NextThemeIcon />
          </ListItemIcon>
          <ListItemText primary={`Switch to ${nextThemeLabel}`} />
        </MenuItem>
        <Divider component="li" />
        {isAuthenticated() ? [
          renderAccountSummary(),
          ...renderAccountItems(),
        ] : renderSignInItems()}
      </Menu>
    );
  };

  const renderProfileMenu = () => {
    return (
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
        slotProps={{
          paper: {
            sx: {
              mt: 1.5,
              borderRadius: 2,
              minWidth: 220,
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.12)",
              backdropFilter: "blur(10px)",
            }
          }
        }}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
      >
        {isAuthenticated() && renderAccountSummary()}
        <Divider component="li" />
        {renderAccountItems()}
      </Menu>
    );
  };

  return (
    <m.div variants={headerVariants} initial="hidden" animate="visible">
      <AppBar
        position="sticky"
        elevation={0}
        color="transparent"
        sx={headerSx}
      >
        <Toolbar sx={{ px: { xs: 2, sm: 3, md: 4 } }}>
          <m.div variants={logoVariants} whileHover="hover" whileTap="tap">
            <Box component={Link} href="/" sx={{ display: "flex", textDecoration: "none", mr: 2 }}>
              <BrandLogo />
            </Box>
          </m.div>

          <Box sx={{ flexGrow: 1 }} />

          {!isMobile && (
            <Box component="nav" aria-label="Main" sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
              {renderNavItems()}
            </Box>
          )}

          <Box sx={{ flexGrow: 1 }} />

          <RegionSelector />

          {!isMobile && (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, ml: 0.5 }}>
              {isAuthenticated() && <CardSearch key={user?.uid} />}

              {/* Theme Toggle */}
              <Tooltip title={`Switch to ${nextThemeLabel}`} arrow>
                <IconButton
                  onClick={toggleTheme}
                  color="inherit"
                  aria-label={`Switch to ${nextThemeLabel}`}
                  sx={themeToggleSx}
                >
                  <NextThemeIcon aria-hidden="true" />
                </IconButton>
              </Tooltip>

              {/* Profile Button for Desktop */}
              {isAuthenticated() && (
                <>
                <Tooltip title="Account settings">
                  <IconButton
                    onClick={handleMenuOpen}
                    aria-label="Account settings"
                    aria-haspopup="menu"
                    aria-expanded={Boolean(anchorEl)}
                    sx={{ ml: 0.5, p: 0, border: 2, borderColor: "transparent", "&:hover": { borderColor: "secondary.light" } }}
                  >
                   <Avatar 
                        src={user?.photoURL} 
                        alt={user?.displayName || "User"}
                        sx={{ width: 36, height: 36, typography: "subtitle2", bgcolor: "secondary.main", color: "secondary.contrastText" }}
                    >
                         {user?.displayName?.charAt(0) || <PersonIcon />}
                    </Avatar>
                  </IconButton>
                </Tooltip>
                {renderProfileMenu()}
                </>
              )}

              {/* Login Button for Desktop */}
              {!isAuthenticated() && (
                <>
                  <Button
                    variant="contained"
                    onClick={handleSignInMenuOpen}
                    aria-haspopup="menu"
                    aria-expanded={Boolean(signInAnchorEl)}
                    sx={{ ml: 0.5, whiteSpace: "nowrap" }}
                  >
                    Sign in
                  </Button>
                  <Menu
                    anchorEl={signInAnchorEl}
                    open={Boolean(signInAnchorEl)}
                    onClose={handleSignInMenuClose}
                    slotProps={{
                      paper: {
                        sx: {
                          mt: 1.5,
                          borderRadius: 2,
                          minWidth: 260,
                          boxShadow: "0 8px 32px rgba(0, 0, 0, 0.12)",
                          backdropFilter: "blur(10px)",
                        }
                      }
                    }}
                    transformOrigin={{ horizontal: "right", vertical: "top" }}
                    anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
                  >
                    {renderSignInItems()}
                  </Menu>
                </>
              )}
            </Box>
          )}

          {isMobile && isAuthenticated() && <CardSearch key={user?.uid} />}

          {/* Mobile Menu Button */}
          {isMobile && (
            <IconButton
              color="inherit"
              aria-label="Open menu"
              aria-haspopup="true"
              aria-expanded={Boolean(mobileAnchorEl)}
              onClick={handleMobileMenuOpen}
            >
              <MenuIcon />
            </IconButton>
          )}

          {/* Mobile Menu */}
          {isMobile && renderMobileMenu()}
        </Toolbar>
      </AppBar>
      <AppBanner />
      {/* Closes if another tab switches account: these grants belong to the one that opened it */}
      {botToDisconnect && botToDisconnect.uid === user?.uid && (
        <DisconnectAppDialog
          name="Telegram bot"
          grants={botToDisconnect.grants}
          onClose={() => setBotToDisconnect(null)}
          onDisconnected={() => showBotNotice("Telegram bot disconnected")}
        />
      )}
      {/* Closes if another tab switches account: the confirmation is for the one that opened it */}
      <DeleteAccountDialog
        key={user?.uid} // so a sign-in still running for one account can't change the next one's dialog
        uid={accountToDelete}
        open={Boolean(accountToDelete) && accountToDelete === user?.uid}
        onClose={() => setAccountToDelete(null)}
        onDeleted={() => {
          setAccountToDelete(null);
          setCardCount(0);
          router.push("/");
        }}
      />
      <Snackbar
        open={botNotice.open}
        autoHideDuration={4000}
        onClose={() => setBotNotice((prev) => ({ ...prev, open: false }))}
        message={botNotice.message}
      />
    </m.div>
  );
}

/**
 * Minimal header variant — logo + theme toggle only, no navigation.
 * showRegion adds the country selector.
 * Use on pages that direct mobile users to the app (PhoneAppGate).
 */
export function MinimalHeader({ showRegion = false }) {
  const { mode, toggleTheme } = useAppTheme();
  const nextTheme = { light: "dark", dark: "system", system: "light" }[mode] || "dark";
  const nextThemeLabel = nextTheme === "system" ? "system theme" : `${nextTheme} mode`;
  const NextThemeIcon =
    nextTheme === "dark" ? DarkModeIcon : nextTheme === "system" ? BrightnessAutoIcon : LightModeIcon;

  return (
    <m.div variants={headerVariants} initial="hidden" animate="visible">
      <AppBar
        position="sticky"
        elevation={0}
        color="transparent"
        sx={headerSx}
      >
        <Toolbar sx={{ px: { xs: 2, sm: 3 } }}>
          <m.div variants={logoVariants} whileHover="hover" whileTap="tap">
            <Box component={Link} href="/" sx={{ display: "flex", textDecoration: "none", mr: 2 }}>
              <BrandLogo />
            </Box>
          </m.div>
          <Box sx={{ flexGrow: 1 }} />
          {showRegion && <RegionSelector />}
          <Tooltip title={`Switch to ${nextThemeLabel}`} arrow>
            <IconButton
              onClick={toggleTheme}
              color="inherit"
              aria-label={`Switch to ${nextThemeLabel}`}
              sx={themeToggleSx}
            >
              <NextThemeIcon aria-hidden="true" />
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>
    </m.div>
  );
}

export default Header;

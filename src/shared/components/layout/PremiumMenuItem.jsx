"use client";

import PropTypes from "prop-types";
import { ListItemIcon, ListItemText, MenuItem } from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { APP_STORE_SUBSCRIPTIONS_URL, getPlaySubscriptionUrl } from "@/core/utils/deviceUtils";
import { TELEGRAM_BOT_URL } from "@/core/utils/telegramBot";

// Premium is changed or cancelled only where it was bought
const manageLink = ({ platform, product_id: productId }) => {
  switch (platform) {
    case "apple":
      return { href: APP_STORE_SUBSCRIPTIONS_URL, label: "Manage in the App Store" };
    case "google":
      return { href: getPlaySubscriptionUrl(productId), label: "Manage in Google Play" };
    case "telegram":
      return { href: TELEGRAM_BOT_URL, label: "Send /premium in Telegram to manage it" };
    default:
      return null;
  }
};

// The store is still trying to take the payment
const paymentFailed = ({ status }) => status === "grace_period" || status === "billing_retry";

// expires_at is in seconds. Without a valid one there is no date to show.
const dateLine = (subscription) => {
  const { expires_at: expiresAt, auto_renew: autoRenew } = subscription;
  const date = expiresAt ? new Date(expiresAt * 1000) : null;
  if (!date || Number.isNaN(date.getTime())) return null;
  const day = date.toLocaleDateString(undefined, { dateStyle: "medium" });
  // A renewal date would be a guess
  if (paymentFailed(subscription)) return `Payment didn’t go through. Ends on ${day} unless it’s fixed.`;
  return `${autoRenew ? "Renews" : "Ends"} on ${day}`;
};

/** Premium in the account menu (Figma: Premium / Status / Active on web), with where to manage it. */
const PremiumMenuItem = ({ subscription, onClick, ...menuItemProps }) => {
  const manage = manageLink(subscription);
  const date = dateLine(subscription);
  const link = manage
    ? { component: "a", href: manage.href, target: "_blank", rel: "noopener noreferrer", onClick }
    : { disableRipple: true };

  return (
    <MenuItem
      {...menuItemProps}
      {...link}
      sx={(theme) => ({
        mx: 1,
        my: 1,
        px: 1,
        py: 1,
        borderRadius: 2,
        alignItems: "flex-start",
        whiteSpace: "normal",
        bgcolor: `rgba(${theme.vars.palette.success.mainChannel} / 0.1)`,
        // Without a link there is nothing to click, so hovering changes nothing
        "&:hover": { bgcolor: `rgba(${theme.vars.palette.success.mainChannel} / ${manage ? 0.18 : 0.1})` },
        "&.Mui-focusVisible": { bgcolor: `rgba(${theme.vars.palette.success.mainChannel} / 0.18)` },
        ...(!manage && { cursor: "default" }),
      })}
    >
      <ListItemIcon aria-hidden="true">
        {paymentFailed(subscription)
          ? <WarningAmberIcon fontSize="small" color="warning" />
          : <CheckCircleIcon fontSize="small" color="success" />}
      </ListItemIcon>
      <ListItemText
        sx={{ my: 0, maxWidth: 230 }}
        primary="Premium is active"
        secondary={
          <>
            {date && <span style={{ display: "block" }}>{date}</span>}
            {manage && <span style={{ display: "block" }}>{manage.label}</span>}
          </>
        }
        slotProps={{ primary: { variant: "subtitle2" }, secondary: { variant: "caption", component: "div" } }}
      />
    </MenuItem>
  );
};

PremiumMenuItem.propTypes = {
  subscription: PropTypes.shape({
    platform: PropTypes.string,
    product_id: PropTypes.string,
    status: PropTypes.string,
    expires_at: PropTypes.number,
    auto_renew: PropTypes.bool,
  }).isRequired,
  onClick: PropTypes.func,
};

export default PremiumMenuItem;

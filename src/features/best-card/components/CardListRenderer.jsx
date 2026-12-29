"use client";

import {
  ListItem,
  Card,
  CardContent,
  Box,
  Skeleton,
  ListItemIcon,
  ListItemText,
  Typography,
  Chip,
  alpha,
} from "@mui/material";
import Image from "next/image";
import { CreditCard as CreditCardIcon } from "@mui/icons-material";
import useCardImagesData from "@/core/hooks/useCardImagesData";
import { buildCloudflareImageUrl } from "@/core/utils/cloudflareImages";
import { useRegion } from "@/core/providers/RegionContext";
import { cardWorth, formatWorth, hasWorth } from "../cardWorth";

const bankColors = {
  HDFC: "#004C8F",
  ICICI: "#B02A30",
  SBI: "#22409A",
  Axis: "#800000",
  AMEX: "#006FCF",
  YESBank: "#00518F",
  SC: "#0072AA",
  Kotak: "#ED1C24",
  IDFCFirst: "#9C1D26",
  HSBC: "#EE3524",
  OneCard: "#000000",
  RBL: "#21317D",
  IndusInd: "#98272A",
  IDBI: "#00836C",
  Federal: "#F7A800",
  BOB: "#F15A29",
  AU: "#ec691f",
};

const getBankColor = (bankName) => bankColors[bankName] || "#000000";

/** One card's worth as a bar, against the longest one. The text says it all, so the bar is hidden from screen readers. */
const WorthBar = ({ card, metric, longest, isTop, region }) => {
  const worth = cardWorth(card, metric);
  if (worth === null) return null;

  let label = formatWorth(worth, metric, region);
  if (worth === 0 && metric === "miles") label = "No miles";
  // The API gives miles cards no cash value; that isn't the same as earning nothing
  if (worth === 0 && metric === "value" && card.cardType === "miles") label = "No cash value";

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 2, mt: 0.5 }}>
      <Box aria-hidden sx={{ flex: 1, height: 8, borderRadius: 4, bgcolor: "action.hover", overflow: "hidden" }}>
        <Box
          sx={{
            width: `${longest > 0 ? (worth / longest) * 100 : 0}%`,
            height: "100%",
            borderRadius: 4,
            bgcolor: isTop ? "success.main" : "primary.main",
            transition: "width 0.3s ease",
            "@media (prefers-reduced-motion: reduce)": { transition: "none" },
          }}
        />
      </Box>
      <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 80, textAlign: "right" }}>
        {label}
      </Typography>
    </Box>
  );
};

const CardListRenderer = ({
  isCardListLoading,
  isCalculated,
  cardRewards,
  userCards,
  failedImages,
  handleImageError,
  metric,
  isOutdated = false,
}) => {
  const { region } = useRegion();
  const {
    cardImagesData,
    isLoading: isLoadingCardImages,
    error: cardImagesError,
  } = useCardImagesData();

  const findCardDetails = (bank, cardName) => {
    return cardImagesData.find(
      (item) =>
        item.bank.toLowerCase() === bank.toLowerCase() &&
        item.cardName.toLowerCase() === cardName.toLowerCase()
    );
  };

  const renderCardImage = (card) => {
    const bankColor = getBankColor(card.bank);
    const cardDetails = findCardDetails(card.bank, card.cardName);

    if (!cardDetails || failedImages[card.id]) {
      return <CreditCardIcon sx={{ fontSize: 40, color: bankColor }} />;
    }

    const isHorizontal = cardDetails.orientation === "horizontal";

    return (
      <Image
        src={buildCloudflareImageUrl(cardDetails.id, "public")}
        alt={`${card.bank} ${card.cardName}`}
        width={isHorizontal ? 60 : 40}
        height={isHorizontal ? 40 : 60}
        style={{ objectFit: "contain" }}
        onError={() => handleImageError(card.id)}
        unoptimized
      />
    );
  };

  // Nothing to rank until the user runs a calculation: show a hint rather
  // than loading placeholders that look like they never finish.
  if (!isCalculated) {
    return (
      <ListItem sx={{ justifyContent: "center", py: 4 }}>
        <Typography
          variant="body2"
          align="center"
          sx={{ color: "text.secondary", maxWidth: 420 }}
        >
          Enter an amount and press Calculate Best Card to see which of your
          cards earns the most.
        </Typography>
      </ListItem>
    );
  }

  if (isCardListLoading || isLoadingCardImages) {
    return Array(3)
      .fill(0)
      .map((_, index) => (
        <ListItem key={index} sx={{ mb: 2 }}>
          <Card sx={{ width: "100%" }} slots={{ root: "div" }}>
            <CardContent sx={{ display: "flex", alignItems: "center" }}>
              <Skeleton
                variant="rectangular"
                width={60}
                height={40}
                sx={{ mr: 2 }}
              />
              <Box sx={{ width: "100%" }}>
                <Skeleton width="60%" />
                <Skeleton width="40%" />
              </Box>
            </CardContent>
          </Card>
        </ListItem>
      ));
  }

  if (cardImagesError) {
    return (
      <Typography color="error">
        Error loading card images: {cardImagesError.message}
      </Typography>
    );
  }

  const longest = hasWorth(metric)
    ? Math.max(0, ...cardRewards.map((card) => cardWorth(card, metric) ?? 0))
    : 0;

  return cardRewards.map((card, index) => (
    <ListItem key={card.bank + card.cardName} sx={{ mb: 2, borderRadius: 1 }}>
      <Card
        sx={[
          {
            width: "100%",
          },
          index === 0 && !isOutdated
            ? (theme) => ({
                bgcolor: `rgba(${theme.vars.palette.success.mainChannel} / 0.1)`,
                border: `1px solid ${theme.palette.success.main}`,
              })
            : {
                bgcolor: "background.paper",
              },
        ]}
        slots={{ root: "div" }}
      >
        <CardContent sx={{ display: "flex", alignItems: "center" }}>
          <ListItemIcon>
            <Box
              sx={{
                width: 60,
                height: 40,
                position: "relative",
                mr: 2,
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
              slots={{ root: "div" }}
            >
              {renderCardImage(card)}
            </Box>
          </ListItemIcon>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <ListItemText
              primary={
                <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
                  <Typography variant="h6" component="div" sx={{ color: "text.primary" }}>
                    {`${index + 1}. ${card.bank} - ${card.cardName}`}
                  </Typography>
                  {index === 0 && !isOutdated && (
                    <Chip label="Best match" color="success" size="small" sx={{ fontWeight: 600 }} />
                  )}
                </Box>
              }
              secondary={
                <Typography
                  variant="body1"
                  sx={{ color: "text.secondary" }}
                >
                  {card.rewardText}
                </Typography>
              }
            />
            {hasWorth(metric) && (
              <WorthBar
                card={card}
                metric={metric}
                longest={longest}
                isTop={index === 0 && !isOutdated}
                region={region}
              />
            )}
          </Box>
        </CardContent>
      </Card>
    </ListItem>
  ));
};

export { CardListRenderer };

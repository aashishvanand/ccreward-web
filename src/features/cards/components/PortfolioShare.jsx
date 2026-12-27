"use client";

import { useEffect, useImperativeHandle, useMemo, useRef } from "react";
import useCardImagesData from "@/core/hooks/useCardImagesData";
import { buildCloudflareImageUrl } from "@/core/utils/cloudflareImages";
import { useAppTheme } from "@/core/providers/ThemeRegistry";

// Slow art counts as failed, so one stuck image can't hold up the picture
const IMAGE_TIMEOUT_MS = 10000;

// ISO/IEC 7810 ID-1 card ratio, for cards drawn without art
const CARD_RATIO = 1.586;

/** The image, or null when there's none, it fails or it takes too long. Never rejects. */
const loadImage = (imageId) =>
  new Promise((resolve) => {
    const src = buildCloudflareImageUrl(imageId, "public");
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    const timer = setTimeout(() => resolve(null), IMAGE_TIMEOUT_MS);
    const finish = (result) => {
      clearTimeout(timer);
      resolve(result);
    };
    img.crossOrigin = "anonymous";
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = src;
  });

/** Same look as CardArtPlaceholder. The name is written under every card, so it isn't repeated here. */
const drawCardPlaceholder = (ctx, x, y, width, height) => {
  const gradient = ctx.createLinearGradient(x, y, x + width, y + height);
  gradient.addColorStop(0, "#334155");
  gradient.addColorStop(1, "#0F172A");
  ctx.fillStyle = gradient;
  ctx.fillRect(x, y, width, height);

  const iconWidth = 56;
  const iconHeight = 40;
  const iconX = x + (width - iconWidth) / 2;
  const iconY = y + (height - iconHeight) / 2;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
  ctx.lineWidth = 4;
  ctx.strokeRect(iconX, iconY, iconWidth, iconHeight);
  ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
  ctx.fillRect(iconX, iconY + 10, iconWidth, 8);
};

/** Draws the picture. Art that didn't load gets a placeholder; a missing logo or badge is left out. */
const drawPicture = async ({ pictureCards, dark }) => {
  const [loadedImages, [logo, appStoreLogo, googlePlayLogo]] = await Promise.all([
    Promise.all(pictureCards.map((card) => loadImage(card.imageId))),
    Promise.all(
      [
        dark ? "f4bf16b1-527e-4d80-47b4-99989a1ded00" : "b6c3c6f1-a744-4e47-8c50-4c33c84c3900",
        dark ? "d6909a96-9073-4189-84ea-54475d93ac00" : "60ca24d3-0052-4177-4da7-ce7fc0d24a00",
        "9a793092-57c3-41e6-15d3-9801d75ae900",
      ].map(loadImage)
    ),
  ]);

  const width = 1200;
  const padding = 30;
  const headerHeight = 160; // Increased for logo and text space
  const footerHeight = 150; // Space for buttons and text at the bottom
  const columnGap = 12;
  const columns = 4;
  const columnWidth =
    (width - padding * 2 - columnGap * (columns - 1)) / columns;
  const scale = 1.0;

  const columnHeights = Array(columns).fill(headerHeight);

  const layouts = pictureCards.map((card, index) => {
    const img = loadedImages[index];
    const columnIndex = columnHeights.indexOf(Math.min(...columnHeights));
    const x = padding + columnIndex * (columnWidth + columnGap);
    const y = columnHeights[columnIndex];

    // Calculate scaled dimensions while maintaining aspect ratio
    const aspectRatio = img ? img.width / img.height : CARD_RATIO;
    const cardWidth = columnWidth * scale;
    const cardHeight = cardWidth / aspectRatio;

    const textHeight = 45 * scale;
    columnHeights[columnIndex] = y + cardHeight + textHeight + columnGap;

    return {
      x,
      y,
      card,
      img,
      cardWidth,
      cardHeight,
      textHeight,
    };
  });

  const maxHeight = Math.max(...columnHeights) + footerHeight;

  const finalCanvas = document.createElement("canvas");
  finalCanvas.width = width;
  finalCanvas.height = maxHeight;
  const ctx = finalCanvas.getContext("2d");

  ctx.fillStyle = dark ? "#121212" : "#ffffff";
  ctx.fillRect(0, 0, width, maxHeight);

  const logoWidth = 100;

  const textStartX = padding + logoWidth + 20; // Space for logo and gap
  const textStartY = 50; // Adjusted to align logo and text

  // Draw logo slightly higher
  if (logo) {
    const logoHeight = (logo.height / logo.width) * logoWidth;
    ctx.drawImage(logo, padding, textStartY - 20, logoWidth, logoHeight);
  }

  // Draw creative header text
  ctx.fillStyle = dark ? "#ffffff" : "#000000";
  ctx.font = "bold 24px 'Inter Variable', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(
    "ccreward.app - Maximize Your Rewards with the Right Credit Card - MyCards",
    textStartX,
    textStartY + 15
  );

  ctx.font = "18px 'Inter Variable', sans-serif";
  ctx.fillStyle = dark ? "#aaaaaa" : "#666666";
  ctx.fillText(
    "Calculate rewards on every spend and find the Best Card for each purchase.",
    textStartX,
    textStartY + 50
  );

  layouts.forEach(
    ({ x, y, card, img, cardWidth, cardHeight, textHeight }) => {
      // Card background
      ctx.fillStyle = dark ? "#1e1e1e" : "#ffffff";
      ctx.fillRect(x, y, cardWidth, cardHeight + textHeight);

      // Draw card image maintaining aspect ratio
      if (img) ctx.drawImage(img, x, y, cardWidth, cardHeight);
      else drawCardPlaceholder(ctx, x, y, cardWidth, cardHeight);

      // Draw card info
      ctx.fillStyle = dark ? "#ffffff" : "#000000";
      ctx.font = `bold ${14 * scale}px 'Inter Variable', sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(card.cardName, x + 8, y + cardHeight + 18 * scale);

      ctx.fillStyle = dark ? "#aaaaaa" : "#666666";
      ctx.font = `${12 * scale}px 'Inter Variable', sans-serif`;
      ctx.fillText(card.bank, x + 8, y + cardHeight + 35 * scale);
    }
  );

  // Draw footer text
  ctx.fillStyle = dark ? "#ffffff" : "#000000";
  ctx.font = "bold 20px 'Inter Variable', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    "Get ccreward App on Your Device",
    width / 2,
    maxHeight - footerHeight + 30
  );

  ctx.font = "16px 'Inter Variable', sans-serif";
  ctx.fillStyle = dark ? "#aaaaaa" : "#666666";
  ctx.fillText(
    "Download the app to maximize your credit card rewards on the go!",
    width / 2,
    maxHeight - footerHeight + 60
  );

  // App Store and Google Play buttons
  const buttonWidth = 150;
  const buttonHeight = 45;
  const buttonGap = 20;
  const buttonsStartY = maxHeight - footerHeight + 80;

  if (appStoreLogo) {
    ctx.drawImage(
      appStoreLogo,
      width / 2 - buttonWidth - buttonGap / 2,
      buttonsStartY,
      buttonWidth,
      buttonHeight
    );
  }
  if (googlePlayLogo) {
    ctx.drawImage(
      googlePlayLogo,
      width / 2 + buttonGap / 2,
      buttonsStartY,
      buttonWidth,
      buttonHeight
    );
  }

  const url = finalCanvas.toDataURL("image/png");
  // A canvas the browser can't export gives "data:,"
  if (!url.startsWith("data:image/png")) throw new Error("The picture couldn't be exported");

  const failedArt = pictureCards.some((card, index) => card.imageId && !loadedImages[index]);
  return { url, incomplete: failedArt || !logo || !appStoreLogo || !googlePlayLogo };
};

function PortfolioShare({ cards, ref }) {
  // The canvas draws with literal colors; it only needs to know the scheme
  const { resolvedMode } = useAppTheme();
  const dark = resolvedMode === "dark";
  const { cardImagesData, isLoading: isLoadingArt } = useCardImagesData();
  // The last picture: { key, promise, incomplete }. key is everything drawn in it.
  const pictureRef = useRef(null);
  // Calls waiting for the art list
  const artWaiters = useRef([]);

  const pictureCards = useMemo(
    () =>
      cards.map(({ bank, cardName }) => ({
        bank,
        cardName,
        imageId: cardImagesData.find(
          (item) =>
            item.bank.toLowerCase() === bank.toLowerCase() &&
            item.cardName.toLowerCase() === cardName.toLowerCase()
        )?.id,
      })),
    [cards, cardImagesData]
  );

  // What to draw now, for a call that had to wait for the art list
  const latest = useRef({ pictureCards, dark });
  useEffect(() => {
    latest.current = { pictureCards, dark };
    if (isLoadingArt) return;
    artWaiters.current.forEach(({ resolve }) => resolve());
    artWaiters.current = [];
  }, [pictureCards, dark, isLoadingArt]);

  // The list can go away while a call waits (country change); without this the page stays busy
  useEffect(
    () => () => {
      artWaiters.current.forEach(({ reject }) => reject(new Error("The card list was reloaded")));
      artWaiters.current = [];
    },
    []
  );

  const downloadPicture = (pictureUrl) => {
    const link = document.createElement("a");
    link.href = pictureUrl;
    link.download = "ccreward-collection.png";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSocialShare = (platform) => {
    const shareText = "Check out my credit card collection on ccreward! 💳";
    const url = "https://ccreward.app";

    const shareUrls = {
      twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(
        shareText
      )}&url=${encodeURIComponent(url)}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
        url
      )}`,
      reddit: `https://reddit.com/submit?url=${encodeURIComponent(
        url
      )}&title=${encodeURIComponent(shareText)}`,
      telegram: `https://t.me/share/url?url=${encodeURIComponent(
        url
      )}&text=${encodeURIComponent(shareText)}`,
      whatsapp: `https://api.whatsapp.com/send?text=${encodeURIComponent(
        shareText + " " + url
      )}`,
    };

    window.open(shareUrls[platform], "_blank", "noopener,noreferrer");
  };

  /**
   * The picture of the cards as they are now, made once per card list and theme. With
   * retryIncomplete, one that's missing art that failed to load is made again.
   */
  const getPicture = async ({ retryIncomplete = false } = {}) => {
    if (isLoadingArt) {
      await new Promise((resolve, reject) => artWaiters.current.push({ resolve, reject }));
    }
    const drawn = latest.current;
    const key = JSON.stringify(drawn);
    const current = pictureRef.current;
    if (current?.key === key && !(retryIncomplete && current.incomplete)) return current.promise;

    const picture = { key, incomplete: false };
    picture.promise = drawPicture(drawn).then(
      ({ url, incomplete }) => {
        picture.incomplete = incomplete;
        return url;
      },
      (error) => {
        // Drop the failed attempt so Retry starts again
        if (pictureRef.current === picture) pictureRef.current = null;
        throw error;
      }
    );
    pictureRef.current = picture;
    return picture.promise;
  };

  /** "preview" makes the picture, "download" saves it, anything else opens that site. Rejects on failure. */
  const generateAndShare = async (action) => {
    if (action === "preview") {
      await getPicture({ retryIncomplete: true });
    } else if (action === "download") {
      downloadPicture(await getPicture());
    } else {
      handleSocialShare(action);
    }
  };

  useImperativeHandle(ref, () => ({ generateAndShare }));

  return null;
}

export default PortfolioShare;

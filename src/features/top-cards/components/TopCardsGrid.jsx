"use client";

import { useState, useEffect } from "react";
import {
  ImageList,
  ImageListItem,
  Box,
  Typography,
  Button,
  Stack,
  Paper,
  Chip,
} from "@mui/material";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getCurrencySymbol } from "@/core/utils/currency";
import { REGION_SLUGS } from "@/core/config/regions";
import {
  School as SchoolIcon,
  FiberNew as FiberNewIcon,
  Theaters as TheatersIcon,
  Restaurant as RestaurantIcon,
  AccountBalance as AccountBalanceIcon,
  LocalGroceryStore as LocalGroceryStoreIcon,
  LocalHospital as LocalHospitalIcon,
  Security as SecurityIcon,
  Public as PublicIcon,
  Diamond as DiamondIcon,
  Store as StoreIcon,
  ShoppingCart as ShoppingCartIcon,
  LocalGasStation as LocalGasStationIcon,
  DirectionsBus as DirectionsBusIcon,
  Flight as FlightIcon,
  Receipt as ReceiptIcon,
  AccountBalanceWallet as AccountBalanceWalletIcon,
  BusinessCenter as BusinessCenterIcon,
  CarRental as CarRentalIcon,
  Contactless as ContactlessIcon,
  DeliveryDining as DeliveryDiningIcon,
  EvStation as EvStationIcon,
  Home as HomeIcon,
  Hotel as HotelIcon,
  LocalPharmacy as LocalPharmacyIcon,
  LocalTaxi as LocalTaxiIcon,
  QrCode2 as QrCode2Icon,
  RequestQuote as RequestQuoteIcon,
  ShoppingBasket as ShoppingBasketIcon,
  Smartphone as SmartphoneIcon,
  Train as TrainIcon,
} from "@mui/icons-material";
import { m } from "framer-motion";
import { useRegion } from "@/core/providers/RegionContext";
import TiltCard from "@/shared/components/ui/TiltCard";
import { bankDisplayName } from "@/core/utils/bankNames";
import { cardPath } from "@/core/utils/slug";
import { setCachedJson } from '@/core/utils/storage';

// Use a prefix for the cache key to make it dynamic
const CACHE_KEY_PREFIX = "referralData_";
const CACHE_DURATION = 24 * 60 * 60 * 1000; // 24 hours

const categoryIcons = {
  "Newly Added": <FiberNewIcon sx={{ fontSize: 16 }} />,
  Education: <SchoolIcon sx={{ fontSize: 16 }} />,
  Entertainment: <TheatersIcon sx={{ fontSize: 16 }} />,
  "Food & Dining": <RestaurantIcon sx={{ fontSize: 16 }} />,
  "Government/Tax": <AccountBalanceIcon sx={{ fontSize: 16 }} />,
  Groceries: <LocalGroceryStoreIcon sx={{ fontSize: 16 }} />,
  "Healthcare & Medical": <LocalHospitalIcon sx={{ fontSize: 16 }} />,
  Insurance: <SecurityIcon sx={{ fontSize: 16 }} />,
  "International Spends": <PublicIcon sx={{ fontSize: 16 }} />,
  Jewellery: <DiamondIcon sx={{ fontSize: 16 }} />,
  "Offline Shopping": <StoreIcon sx={{ fontSize: 16 }} />,
  "Online Shopping": <ShoppingCartIcon sx={{ fontSize: 16 }} />,
  Petrol: <LocalGasStationIcon sx={{ fontSize: 16 }} />,
  "Singapore Airlines & Scoot": <FlightIcon sx={{ fontSize: 16 }} />,
  "Travel & Transportation": <DirectionsBusIcon sx={{ fontSize: 16 }} />,
  "Utility Bill": <ReceiptIcon sx={{ fontSize: 16 }} />,
  "Wallet Loading": <AccountBalanceWalletIcon sx={{ fontSize: 16 }} />,
  "Bill Payments & Tax": <RequestQuoteIcon sx={{ fontSize: 16 }} />,
  "Business Spends": <BusinessCenterIcon sx={{ fontSize: 16 }} />,
  "Contactless / Mobile Pay": <ContactlessIcon sx={{ fontSize: 16 }} />,
  Flights: <FlightIcon sx={{ fontSize: 16 }} />,
  "Food Delivery": <DeliveryDiningIcon sx={{ fontSize: 16 }} />,
  Hotels: <HotelIcon sx={{ fontSize: 16 }} />,
  "Quick Commerce": <ShoppingBasketIcon sx={{ fontSize: 16 }} />,
  "Railways / IRCTC": <TrainIcon sx={{ fontSize: 16 }} />,
  Rent: <HomeIcon sx={{ fontSize: 16 }} />,
  "Ride-hailing & Public Transport": <LocalTaxiIcon sx={{ fontSize: 16 }} />,
  "Telco & Streaming": <SmartphoneIcon sx={{ fontSize: 16 }} />,
  "UPI / RuPay on UPI": <QrCode2Icon sx={{ fontSize: 16 }} />,
  "Car Rental": <CarRentalIcon sx={{ fontSize: 16 }} />,
  "EV Charging": <EvStationIcon sx={{ fontSize: 16 }} />,
  Pharmacies: <LocalPharmacyIcon sx={{ fontSize: 16 }} />,
};

// Cards from this index on are usually below the fold (masonry has up to 4
// columns), so their images are lazy-loaded.
const LAZY_IMAGE_START_INDEX = 4;

const TopCardsGrid = ({
  cards,
  isMobile,
  isTablet,
  handleCardClick,
  theme,
}) => {
  // Get the current region from the context
  const { region, isInitialized } = useRegion();
  // Card links follow the page's region (/sg/... lists SG cards). The context
  // region is null during the server render, which used to emit /in/ links
  // for Singapore cards that crawlers then followed into 404s.
  const pathSegment = usePathname()?.split("/")[1];
  const pathRegion = REGION_SLUGS.includes(pathSegment) ? pathSegment : null;
  const linkRegion = pathRegion || region?.toLowerCase() || 'in';
  const [referralData, setReferralData] = useState({});
  const cols = isMobile ? 2 : isTablet ? 3 : 4;

  // Create a region-specific cache key
  const cacheKey = region ? `${CACHE_KEY_PREFIX}${region.toLowerCase()}` : null;

  useEffect(() => {
    // Don't fetch if region is not initialized or not available
    if (!isInitialized || !region || !cacheKey) {
      return;
    }

    const fetchReferralData = async () => {
      try {
        // Check cache first
        const cachedData = localStorage.getItem(cacheKey);
        if (cachedData) {
          const { data, timestamp } = JSON.parse(cachedData);
          if (Date.now() - timestamp < CACHE_DURATION) {
            setReferralData(data);
            return;
          }
        }

        // Fetch fresh data for the current region
        const response = await fetch(`https://files.ccreward.app/referral_${region.toLowerCase()}.json`);
        if (response.ok) {
          const data = await response.json();
          setReferralData(data);
          
          // Cache the data with region-specific key
          setCachedJson(cacheKey, data);
        }
      } catch (error) {
        console.error('Error fetching referral data for region:', region, error);
        
        // Try to use cached data even if expired
        const cachedData = localStorage.getItem(cacheKey);
        if (cachedData) {
          try {
            const { data } = JSON.parse(cachedData);
            setReferralData(data);
          } catch (parseError) {
            console.error('Error parsing cached referral data:', parseError);
          }
        }
      }
    };

    fetchReferralData();
  }, [region, isInitialized, cacheKey]);

  return (
    <ImageList variant="masonry" cols={cols} gap={16}>
      {cards.map((card, index) => {
        const referralInfo = referralData[`${card.bank}_${card.cardName}`];
        
        return (
          <ImageListItem key={`${card.bank}-${card.cardName}-${index}`}>
            <m.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.4,
                // Cap the stagger so cards far down a long list don't wait
                // seconds to appear.
                delay: Math.min(index, 8) * 0.1,
                ease: "easeOut",
              }}
              whileHover={{
                y: -4,
                transition: { duration: 0.2 },
              }}
            >
              <Paper
                elevation={2}
                sx={{
                  borderRadius: 2,
                  cursor: "pointer",
                  transition: "box-shadow 0.3s ease, border-color 0.3s ease",
                  "&:hover": {
                    elevation: 8,
                    borderColor: "primary.main",
                  },
                  position: "relative",
                  overflow: "hidden",
                }}
                onClick={() => handleCardClick(card.bank, card.cardName)}
              >
                {/* Referral badge */}
                {referralInfo && (
                  <Chip
                    label={`${getCurrencySymbol(region)}${referralInfo.amount} Referral`}
                    size="small"
                    color="success"
                    sx={{
                      position: "absolute",
                      top: 8,
                      right: 8,
                      fontSize: "0.7rem",
                      zIndex: 1,
                    }}
                  />
                )}

                <TiltCard
                  src={card.image}
                  alt={`${bankDisplayName(card.bank)} ${card.cardName}`}
                  orientation={card.orientation}
                  width="100%"
                  // The first row loads right away; later cards wait until
                  // they are scrolled near.
                  loading={index >= LAZY_IMAGE_START_INDEX ? "lazy" : undefined}
                />

                <Box sx={{ p: 2 }}>
                    <Typography
                    variant="h6"
                    component="h3"
                    sx={{
                        fontWeight: 600,
                        mb: 1,
                        fontSize: isMobile ? "1rem" : "1.1rem",
                        lineHeight: 1.2,
                    }}
                    >
                    {bankDisplayName(card.bank)}
                    </Typography>

                    <Typography
                      variant="body2"
                      sx={{
                        color: "text.secondary",
                        mb: 2,
                        fontSize: isMobile ? "0.8rem" : "0.875rem",
                        lineHeight: 1.3
                      }}>
                    {card.cardName}
                    </Typography>

                    {card.categories && card.categories.length > 0 && (
                    <Stack direction="row" spacing={0.5} sx={{ mb: 2, flexWrap: "wrap", gap: 0.5 }}>
                        {card.categories.slice(0, isMobile ? 2 : 3).map((category, catIndex) => (
                        <Chip
                            key={catIndex}
                            icon={categoryIcons[category]}
                            label={category}
                            size="small"
                            variant="outlined"
                            sx={{
                            fontSize: isMobile ? "0.6rem" : "0.7rem",
                            height: "auto",
                            "& .MuiChip-label": {
                                padding: "2px 4px",
                            },
                            }}
                        />
                        ))}
                        {card.categories.length > (isMobile ? 2 : 3) && (
                        <Chip
                            label={`+${card.categories.length - (isMobile ? 2 : 3)}`}
                            size="small"
                            variant="outlined"
                            sx={{
                            fontSize: isMobile ? "0.6rem" : "0.7rem",
                            height: "auto",
                            "& .MuiChip-label": {
                                padding: "2px 4px",
                            },
                            }}
                        />
                        )}
                    </Stack>
                    )}

                    <Stack direction="column" spacing={1} sx={{ mt: "auto" }}>
                        <Button
                            component={Link}
                            href={cardPath(linkRegion, card.bank, card.cardName)}
                            variant="outlined"
                            size="small"
                            fullWidth
                            sx={{
                                borderRadius: 1.5,
                                textTransform: "none",
                                fontSize: isMobile ? "0.8rem" : "0.875rem",
                            }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            View Card Details
                        </Button>
                        <Button
                            variant="contained"
                            size="small"
                            fullWidth
                            sx={{
                                borderRadius: 1.5,
                                textTransform: "none",
                                fontSize: isMobile ? "0.8rem" : "0.875rem",
                            }}
                            onClick={() => handleCardClick(card.bank, card.cardName)}
                        >
                            Calculate Rewards
                        </Button>
                    </Stack>
                </Box>
              </Paper>
            </m.div>
          </ImageListItem>
        );
      })}
    </ImageList>
  );
};

export default TopCardsGrid;

"use client";

import { addCardFailure } from "../addCardErrors";
import SupportAction from "@/shared/components/ui/SupportAction";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  Box,
  Container,
  Typography,
  Alert,
  Paper,
  Stack,
  useTheme,
  useScrollTrigger,
  alpha,
  Button,
  IconButton,
} from "@mui/material";
import { Add as AddIcon, Close as CloseIcon, CreditCard as CreditCardIcon, EmojiEvents as EmojiEventsIcon } from "@mui/icons-material";
import Link from "@/shared/components/NextLink";
import { useAuth } from "@/core/providers/AuthContext";
import {
  getUserCards,
  addUserCard,
  updateUserCard,
  deleteUserCard,
} from "@/core/services/api";
import { notifyCardUpdate } from "@/core/utils/events";
import { cardId } from "@/core/utils/cardValues";
import { loadDueDays, saveDueDays } from "@/core/utils/dueDays";
import { loadPointsBalances, savePointsBalance } from "@/core/utils/pointsBalances";
import Header from "@/shared/components/layout/Header";
import Footer from "@/shared/components/layout/Footer";
import PageHeader from "@/shared/components/layout/PageHeader";
import BillingDates from "./BillingDates";
import CardGridSkeleton from "./CardGridSkeleton";
import CardList from "./CardList";
import AddCardDialog from "./AddCardDialog";
import CardDetailsModal from "./CardDetailsModal";
import { Share as ShareIcon } from "@mui/icons-material";
import PortfolioShare from "./PortfolioShare";
import { SpeedDial, SpeedDialAction, SpeedDialIcon } from "@mui/material";
import ShareDialog from "./ShareDialog";
import { useRegion } from "@/core/providers/RegionContext";
import { m } from "framer-motion";
import {
  useAnalytics,
  usePagePerformance,
  useEngagementTracking,
  useJourneyTracking,
  useComponentAnalytics,
} from "@/core/hooks/useAnalytics";

const UNDO_TIME_MS = 8000;

const pageVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 260,
      damping: 20,
      when: "beforeChildren",
      staggerChildren: 0.1,
    },
  },
  exit: {
    opacity: 0,
    y: -20,
    transition: { duration: 0.3 },
  },
};

function MyCardsPage() {
  const { region } = useRegion();
  const theme = useTheme();
  const {
    trackButtonClick,
    trackFeatureUsage,
    trackConversion,
    trackEvent,
    trackError,
  } = useAnalytics();
  const { recordCustomMetric } = usePagePerformance("my-cards");
  const { trackCustomEngagement } = useEngagementTracking();
  const { trackJourneyStep, trackJourneyCompletion } = useJourneyTracking();
  const { trackComponentError, trackComponentInteraction } =
    useComponentAnalytics("MyCardsPage");
  const [cards, setCards] = useState([]);
  const [isAddCardDialogOpen, setIsAddCardDialogOpen] = useState(false);
  const [alert, setAlert] = useState({
    open: false,
    message: "",
    severity: "info",
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  // The list of this account and country has loaded once, so its length means something
  const [hasLoaded, setHasLoaded] = useState(false);
  // Best Card sends people with too few cards here with ?add=1
  const addRequested = useRef(false);
  // A card can finish saving after the dialog was closed; its message then goes on the page
  const addDialogOpen = useRef(false);
  addDialogOpen.current = isAddCardDialogOpen;
  // The account and country the cards on screen belong to
  const cardsScope = useRef(null);
  // Only the latest load may change the page
  const latestLoad = useRef(0);
  const loadPending = useRef(false);
  const [dueDaysVersion, setDueDaysVersion] = useState(0); // goes up when Undo puts days to pay back
  const portfolioRef = useRef(null);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  // The card whose details were opened from the message after adding it or from the list of dates
  const [openedCard, setOpenedCard] = useState(null);
  const regionRef = useRef(region);
  const { user, isAuthenticated, loading, isNewUser, markUserAsNotNew } =
    useAuth();

  // The dialog holds one account's card in one country: never save or delete it in another
  useEffect(() => {
    setOpenedCard(null);
    // Nor put a removed card back into another account or country
    setAlert((current) => (current.removed ? { ...current, open: false, removed: null } : current));
  }, [user?.uid, region]);

  useEffect(() => {
    // After a failed Undo it stays: closing it would lose the card's details
    if (!alert.open || !alert.removed || alert.removed.undoFailed) return undefined;
    const timer = setTimeout(
      () => setAlert((current) => (current === alert ? { ...current, open: false } : current)),
      UNDO_TIME_MS
    );
    return () => clearTimeout(timer);
  }, [alert]);

  const trigger = useScrollTrigger({
    disableHysteresis: true,
    threshold: 100,
  });

  useEffect(() => {
    trackFeatureUsage("my_cards_page_loaded", {
      region,
      user_authenticated: isAuthenticated(),
      user_id: user?.uid || "anonymous",
      is_new_user: isNewUser,
    });
    trackJourneyStep("my_cards_accessed", {
      source: "direct_navigation",
      user_type: "authenticated",
    });
    recordCustomMetric("page_load_time", performance.now());
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("add")) return;
    addRequested.current = true;
    // Or a reload would open the dialog again
    url.searchParams.delete("add");
    window.history.replaceState(window.history.state, "", url);
  }, []);

  const userRef = useRef(user);
  userRef.current = user;
  const selectedRegion = useRef(region);
  selectedRegion.current = region;

  const fetchUserCards = useCallback(async () => {
    // Asked for before the account or country changed, e.g. after adding a card there
    if (user?.uid !== userRef.current?.uid || region !== selectedRegion.current) return;
    const load = ++latestLoad.current;
    loadPending.current = Boolean(user);
    if (!user) {
      setIsLoading(false);
      return;
    }

    const startTime = performance.now();
    trackEvent("cards_fetch_started", {
      user_id: user.uid,
      region,
    });

    try {
      setIsLoading(true);
      setLoadFailed(false);
      const currentRegion = region;
      const scope = `${user.uid}_${currentRegion}`;
      if (cardsScope.current !== scope) {
        // If this load fails, another country's cards must not stay: a change or a deletion
        // would go to the wrong one
        cardsScope.current = scope;
        setCards([]);
        setHasLoaded(false);
      }
      const fetchedCards = await getUserCards(currentRegion?.toLowerCase());
      if (load !== latestLoad.current) return;
      const fetchDuration = performance.now() - startTime;
      setCards(fetchedCards);
      setHasLoaded(true);
      regionRef.current = currentRegion;
      trackEvent("cards_fetch_success", {
        user_id: user.uid,
        region: currentRegion,
        cards_count: fetchedCards.length,
        fetch_duration: Math.round(fetchDuration),
        cache_cleared: true,
      });
      recordCustomMetric("cards_fetch_duration", Math.round(fetchDuration));
      recordCustomMetric("user_cards_count", fetchedCards.length);

      if (fetchedCards.length > 0) {
        const bankDiversity = new Set(fetchedCards.map((card) => card.bank))
          .size;
        const hasNetworkInfo = fetchedCards.filter(
          (card) => card.network
        ).length;

        trackEvent("portfolio_insights", {
          total_cards: fetchedCards.length,
          unique_banks: bankDiversity,
          cards_with_network: hasNetworkInfo,
          diversity_score: bankDiversity / fetchedCards.length,
          region: currentRegion,
        });
      }
    } catch (error) {
      if (load !== latestLoad.current) return;
      setLoadFailed(true);
      const fetchDuration = performance.now() - startTime;
      trackComponentError("cards_fetch_failed", {
        error_message: error.message,
        fetch_duration: Math.round(fetchDuration),
        user_id: user.uid,
        region,
      });
      console.error("❌ Error fetching cards:", error);
      showAlert("Error fetching cards. Please try again later.", "error");
    } finally {
      if (load === latestLoad.current) {
        loadPending.current = false;
        setIsLoading(false);
      }
    }
  }, [user, region, trackEvent, trackComponentError, recordCustomMetric]);

  useEffect(() => {
    if (region !== regionRef.current && isAuthenticated()) {
      trackEvent("region_changed_cards_page", {
        old_region: regionRef.current,
        new_region: region,
        cards_count: cards.length,
      });
      trackJourneyStep("region_switch_cards_refresh", {
        from_region: regionRef.current,
        to_region: region,
      });
      fetchUserCards();
    }
  }, [
    region,
    isAuthenticated,
    fetchUserCards,
    cards.length,
    trackEvent,
    trackJourneyStep,
  ]);

  useEffect(() => {
    if (isAuthenticated()) {
      fetchUserCards();
    }
  }, [isAuthenticated, fetchUserCards]);

  useEffect(() => {
    const handleRegionChanged = (event) => {
      const newRegion = event.detail?.region;
      trackEvent("region_event_received", {
        new_region: newRegion,
        current_region: regionRef.current,
        cards_count: cards.length,
      });
      if (newRegion && newRegion !== regionRef.current && isAuthenticated()) {
        fetchUserCards();
      }
    };
    window.addEventListener("region-changed", handleRegionChanged);
    return () => {
      window.removeEventListener("region-changed", handleRegionChanged);
    };
  }, [isAuthenticated, fetchUserCards, cards.length, trackEvent]);

  const getSharePicture = async () => {
    const startTime = performance.now();
    try {
      // Not there while the cards are loading again
      if (!portfolioRef.current) throw new Error("The cards aren't loaded");
      const picture = await portfolioRef.current.getPicture();
      recordCustomMetric("portfolio_share_time", Math.round(performance.now() - startTime));
      return picture;
    } catch (error) {
      trackShare("generate", error);
      throw error; // ShareDialog shows it
    }
  };

  // method: "share", "copy" or "download", or "generate" when the picture couldn't be made
  const trackShare = (method, error) => {
    trackButtonClick("portfolio_share_attempt", {
      platform: method,
      cards_count: cards.length,
    });
    if (error) {
      trackComponentError("portfolio_share_failed", {
        platform: method,
        error_message: error.message,
        cards_count: cards.length,
      });
      return;
    }
    trackConversion("portfolio_shared", 1);
    trackJourneyCompletion("portfolio_share_success", {
      platform: method,
      cards_count: cards.length,
    });
    trackEvent("portfolio_share_success", {
      platform: method,
      cards_count: cards.length,
    });
  };

  // changes: only the details edited in the dialog, so an edit made elsewhere meanwhile is kept
  const handleUpdateCard = async (updatedCard, changes) => {
  trackButtonClick("card_update_attempt", {
    card_bank: updatedCard.bank,
    card_name: updatedCard.cardName,
    has_network: !!updatedCard.network,
    // REMOVE: has_limit: !!updatedCard.limit,
  });
  trackJourneyStep("card_update_initiated", {
    card_bank: updatedCard.bank,
    update_type: "details",
  });
  try {
    const country = updatedCard.country || (region || 'IN').toLowerCase();
    const apiPayload = {
      bank: updatedCard.bank,
      cardName: updatedCard.cardName,
      country,
      ...changes,
    };
    await updateUserCard(apiPayload);
    setCards((prevCards) =>
      prevCards.map((card) =>
        card.bank === updatedCard.bank && card.cardName === updatedCard.cardName
          ? { ...card, ...changes }
          : card
      )
    );
    notifyCardUpdate();
    trackEvent("card_update_success", {
      user_id: user.uid,
      card_bank: updatedCard.bank,
      card_name: updatedCard.cardName,
      updated_fields: Object.keys(changes),
    });
    trackJourneyCompletion("card_update_success", {
      card_bank: updatedCard.bank,
    });
    showAlert("Card updated successfully", "success");
    return true;
  } catch (error) {
    trackComponentError("card_update_failed", {
      card_bank: updatedCard.bank,
      error_message: error.message,
      user_id: user.uid,
    });
    console.error("Error updating card:", error);
    if (error.response?.data?.code === "CARD_NOT_FOUND") {
      showAlert("This card was removed from your cards on another device, so your changes weren't saved.", "warning");
      notifyCardUpdate();
      await fetchUserCards();
      return true; // nothing left to edit: closes the dialog
    }
    showAlert("Error updating card. Please try again later.", "error");
    return false;
  }
};

  const handleAddCard = async (newCard) => {
  trackButtonClick("add_card_attempt", {
    card_bank: newCard.bank,
    card_name: newCard.cardName,
    user_cards_count: cards.length,
    // CHANGE: Remove limit and billingDate references, only check for network
    has_additional_details: !!(newCard.network),
  });
  
  trackJourneyStep("add_card_initiated", {
    card_bank: newCard.bank,
    card_name: newCard.cardName,
    current_portfolio_size: cards.length,
  });
  
  try {
    const isDuplicate = cards.some(
      (card) =>
        card.bank === newCard.bank && card.cardName === newCard.cardName
    );
    if (isDuplicate) {
      trackEvent("add_card_duplicate_prevented", {
        card_bank: newCard.bank,
        card_name: newCard.cardName,
        user_id: user.uid,
      });
      return { message: "This card is already in your collection.", severity: "info" };
    }
    const country = (region || 'IN').toLowerCase();
    const apiPayload = {
      bank: newCard.bank,
      cardName: newCard.cardName,
      country,
      ...(newCard.network && { network: newCard.network }),
      ...(newCard.lastFourDigits && { lastFourDigits: newCard.lastFourDigits }),
      ...(newCard.billingDate && { billingDate: newCard.billingDate }),
      ...(newCard.limit && { limit: newCard.limit }),
      ...(newCard.since && { since: newCard.since }),
      ...(newCard.noAnnualFee !== undefined && { noAnnualFee: newCard.noAnnualFee }),
    };
    await addUserCard(apiPayload);
    await fetchUserCards();
    notifyCardUpdate();
    trackConversion("card_added", 1);
    trackJourneyCompletion("add_card_success", {
      card_bank: newCard.bank,
      card_name: newCard.cardName,
      new_portfolio_size: cards.length + 1,
    });
    trackEvent("card_add_success", {
      user_id: user.uid,
      card_bank: newCard.bank,
      card_name: newCard.cardName,
      new_total_cards: cards.length + 1,
      card_network: newCard.network,
      // CHANGE: Remove limit reference, only check for network
      has_custom_details: !!(newCard.network),
      region,
    });
    recordCustomMetric("user_portfolio_growth", cards.length + 1);
    const newCount = cards.length + 1;
    if ([1, 2, 5, 10, 15, 20].includes(newCount)) {
      trackEvent("portfolio_milestone_reached", {
        milestone: newCount,
        user_id: user.uid,
        card_added: `${newCard.bank} ${newCard.cardName}`,
      });
    }
    // The dialog says so while it's open, and the page once it closes
    if (!addDialogOpen.current) showCardsAdded([newCard]);
    if (isNewUser) {
      trackEvent("first_card_added_new_user", {
        user_id: user.uid,
        card_bank: newCard.bank,
        time_to_first_card:
          Date.now() -
          (user.metadata?.creationTime
            ? new Date(user.metadata.creationTime).getTime()
            : Date.now()),
      });
      markUserAsNotNew();
    }
    return null;
  } catch (error) {
    trackComponentError("add_card_failed", {
      card_bank: newCard.bank,
      card_name: newCard.cardName,
      error_message: error.message,
      user_id: user.uid,
    });
    console.error("Error adding card:", error);
    const failure = addCardFailure(error);
    if (!addDialogOpen.current) showAlert(failure.message, failure.severity, null, null, failure.support);
    return failure;
  }
};

  const handleDeleteCard = async (bank, cardName) => {
    trackButtonClick("delete_card_attempt", {
      card_bank: bank,
      card_name: cardName,
      current_cards_count: cards.length,
    });
    trackJourneyStep("card_deletion_initiated", {
      card_bank: bank,
      card_name: cardName,
      portfolio_size_before: cards.length,
    });
    try {
      const country = (region || 'IN').toLowerCase();
      const id = cardId({ bank, cardName });
      // For Undo: what the server forgets, and what is only kept on this device
      const removed = {
        card: cards.find((card) => card.bank === bank && card.cardName === cardName),
        points: loadPointsBalances(user.uid, region)[id],
        dueDays: loadDueDays(user.uid, region)[id],
        uid: user.uid,
        region,
      };
      await deleteUserCard({ bank, cardName, country });
      // Added again later, the card starts without the old balance and days to pay
      savePointsBalance(user.uid, region, id, undefined);
      saveDueDays(user.uid, region, id, undefined);
      setCards((prevCards) =>
        prevCards.filter(
          (card) => card.bank !== bank || card.cardName !== cardName
        )
      );
      notifyCardUpdate();
      trackEvent("card_delete_success", {
        user_id: user.uid,
        card_bank: bank,
        card_name: cardName,
        remaining_cards: cards.length - 1,
        region,
      });
      trackJourneyCompletion("card_deletion_success", {
        card_bank: bank,
        new_portfolio_size: cards.length - 1,
      });
      recordCustomMetric("user_portfolio_size", cards.length - 1);
      if (cards.length === 1) {
        trackEvent("portfolio_emptied", {
          user_id: user.uid,
          last_card_removed: `${bank} ${cardName}`,
        });
      }
      // Nothing to undo on screen once the account or country has changed
      if (removed.uid === userRef.current?.uid && region === selectedRegion.current) {
        showAlert(`${bank} ${cardName} removed from your cards.`, "success", null, removed.card ? removed : null);
      }
    } catch (error) {
      trackComponentError("card_delete_failed", {
        card_bank: bank,
        card_name: cardName,
        error_message: error.message,
        user_id: user.uid,
      });
      console.error("Error deleting card:", error);
      showAlert("Error deleting card. Please try again later.", "error");
    }
  };

  const handleUndoRemove = async (removed) => {
    const { card, points, dueDays, uid, region: cardRegion, undoFailed } = removed;
    closeAlert();
    if (uid !== userRef.current?.uid || cardRegion !== selectedRegion.current) return;
    const { bank, cardName, network, lastFourDigits, billingDate, limit, since, noAnnualFee } = card;
    trackButtonClick("card_remove_undo", { card_bank: bank, card_name: cardName });
    const country = (cardRegion || 'IN').toLowerCase();
    const isCard = (other) => other.bank === bank && other.cardName === cardName;
    const loadBefore = latestLoad.current;
    try {
      // A failed try may still have reached the server
      const isBack = undoFailed && (await getUserCards(country)).some(isCard);
      if (!isBack) await addUserCard({
        bank,
        cardName,
        country,
        ...(network && { network }),
        ...(lastFourDigits && { lastFourDigits }),
        ...(billingDate && { billingDate }),
        ...(limit && { limit }),
        ...(since && { since }),
        ...(typeof noAnnualFee === "boolean" && { noAnnualFee }),
      }, { onlyAsUid: uid });
      if (uid !== userRef.current?.uid) return;
      if (points !== undefined) savePointsBalance(uid, cardRegion, cardId(card), points);
      if (dueDays !== undefined) {
        saveDueDays(uid, cardRegion, cardId(card), dueDays);
        setDueDaysVersion((version) => version + 1);
      }
      if (cardRegion !== selectedRegion.current) return;
      setCards((prevCards) => (prevCards.some(isCard) ? prevCards : [...prevCards, card]));
      // The list was loaded meanwhile, or still is, maybe from before the card was back
      if (latestLoad.current !== loadBefore || loadPending.current) fetchUserCards();
      notifyCardUpdate();
      showAlert(`${bank} ${cardName} is back in your cards.`, "success");
    } catch (error) {
      trackComponentError("card_remove_undo_failed", { card_bank: bank, error_message: error.message });
      console.error("Error putting the card back:", error);
      if (uid !== userRef.current?.uid || cardRegion !== selectedRegion.current) return;
      const failure = addCardFailure(error);
      showAlert(failure.message, "error", null, { ...removed, undoFailed: true }, failure.support);
    }
  };

  const showCardsAdded = (added) => {
    if (added.length === 1) {
      const [{ bank, cardName }] = added;
      showAlert("Card added successfully", "success", { bank, cardName });
    } else {
      showAlert(`${added.length} cards added successfully`, "success");
    }
  };

  const handleOpenAddDialog = (source = "speed_dial") => {
    trackButtonClick("add_card_dialog_open", {
      source,
      current_cards_count: cards.length,
    });
    trackCustomEngagement("add_card_interaction", {
      current_portfolio_size: cards.length,
    });
    setIsAddCardDialogOpen(true);
  };

  const handleOpenShareDialog = () => {
    trackButtonClick("share_dialog_open", {
      source: "speed_dial",
      cards_count: cards.length,
    });
    trackCustomEngagement("share_portfolio_interaction", {
      portfolio_size: cards.length,
    });
    setShareDialogOpen(true);
  };

  // addedCard: the card this message is about, to offer its details
  // removed: the card just removed with its saved values, to offer Undo
  // support: details for a Contact support button
  const showAlert = (message, severity = "info", addedCard = null, removed = null, support = null) => {
    setAlert({ open: true, message, severity, addedCard, removed, support });
    trackEvent("alert_shown", {
      message_type: severity,
      message_content: message.substring(0, 50),
    });
  };

  const handleCardListInteraction = (interactionType, cardData = {}) => {
    trackComponentInteraction("card_list_interaction", {
      interaction_type: interactionType,
      cards_count: cards.length,
      ...cardData,
    });
  };

  useEffect(() => {
    const handleScroll = () => {
      const scrollPercent = Math.round(
        (window.scrollY /
          (document.documentElement.scrollHeight - window.innerHeight)) *
          100
      );
      if (scrollPercent > 0 && scrollPercent % 25 === 0) {
        trackCustomEngagement("page_scroll", {
          scroll_percentage: scrollPercent,
          cards_count: cards.length,
        });
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [cards.length, trackCustomEngagement]);

  useEffect(() => {
  // Only when the account really has no cards here, not while they load
  if (cards.length === 0 && user?.uid && !isLoading && !loadFailed) {
    trackEvent("empty_portfolio_viewed", {
      user_id: user?.uid,
      is_new_user: isNewUser,
      region,
    });
  }
}, [cards.length, user?.uid, isLoading, loadFailed, isNewUser, region, trackEvent]);


  // Once the cards are in, so the dialog can say how many are missing
  useEffect(() => {
    if (!hasLoaded || !addRequested.current) return;
    addRequested.current = false;
    handleOpenAddDialog("best_card");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the cards are first in
  }, [hasLoaded]);

  // Not in the list when the reload after adding failed or the country has changed
  const addedCard = alert.addedCard && cards.find(
    (card) => card.bank === alert.addedCard.bank && card.cardName === alert.addedCard.cardName
  );
  const closeAlert = () => setAlert((current) => ({ ...current, open: false }));

  const renderContent = () => {
    if (isLoading || loading) {
      return <CardGridSkeleton />;
    }
    if (cards.length === 0 && loadFailed) {
      return (
        <Box sx={{ textAlign: "center", py: 8 }}>
          <Typography sx={{ mb: 2 }}>We couldn&apos;t load your cards.</Typography>
          <Button variant="contained" onClick={fetchUserCards}>Try again</Button>
        </Box>
      );
    }
    if (cards.length === 0) {
      return (
        <Paper
          elevation={0}
          sx={{
            p: 8,
            textAlign: "center",
            bgcolor: "background.paper",
            borderRadius: 4,
            border: "1px dashed",
            borderColor: "divider",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 2,
          }}
        >
          <Box
            sx={{
              width: 80,
              height: 80,
              borderRadius: "50%",
              bgcolor: `rgba(${theme.vars.palette.primary.mainChannel} / 0.1)`,
              color: "primary.main",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              mb: 2,
            }}
          >
            <CreditCardIcon sx={{ fontSize: 48 }} />
          </Box>
          <Typography variant="h5" gutterBottom sx={{
            fontWeight: "bold"
          }}>
            No cards yet
          </Typography>
          <Typography
            sx={{
              color: "text.secondary",
              maxWidth: 400,
              mb: 3
            }}>
            Start building your portfolio by adding your first credit card. 
            We'll help you track rewards and benefits.
          </Typography>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => handleOpenAddDialog("empty_state")}
            sx={{
              px: 4,
              py: 1.5,
              borderRadius: 2,
              background: `linear-gradient(45deg, ${theme.palette.primary.main} 30%, ${theme.palette.primary.light} 90%)`,
              boxShadow: '0 3px 5px 2px rgba(33, 203, 243, .3)',
            }}
          >
            Add Your First Card
          </Button>
        </Paper>
      );
    }
    return (
      <>
        {cards.length === 1 && (
          <Paper
            elevation={3}
            sx={{
              p: 3,
              mb: 4,
              bgcolor: theme.palette.info.light,
              color: theme.palette.info.contrastText,
              borderRadius: 2,
            }}
          >
            <Typography variant="h6" sx={{ mb: 2 }}>
              Great start! You've added your first card.
            </Typography>
            <Typography>
              Add one more card to use our &quot;Best Card&quot; feature and
              start comparing rewards!
            </Typography>
          </Paper>
        )}
        {cards.length > 0 && (
          <PortfolioShare ref={portfolioRef} cards={cards} />
        )}
        {cards.length > 0 && (
          <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 2 }}>
            <Button component={Link} href="/milestones" startIcon={<EmojiEventsIcon />}>
              Milestones for all my cards
            </Button>
          </Box>
        )}
        <BillingDates
          key={`${user?.uid}_${region}`}
          cards={cards}
          uid={user?.uid}
          region={region}
          dueDaysVersion={dueDaysVersion}
          onAddStatementDay={setOpenedCard}
        />
        <CardList
          cards={cards}
          onDeleteCard={handleDeleteCard}
          onUpdateCard={handleUpdateCard}
          onInteraction={handleCardListInteraction}
        />
      </>
    );
  };

  return (
    <m.div
      variants={pageVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
    >
      <Box
        sx={{ display: "flex", flexDirection: "column", minHeight: "100vh", position: "relative", overflow: "hidden" }}
      >
        <Header />
        <Container
          component="main" id="main"
          sx={{
            py: 4,
            flexGrow: 1,
            pb: { xs: 10, sm: 12 },
          }}
          maxWidth="lg"
        >
          <Stack spacing={4}>
            <PageHeader 
                title="My Cards" 
                subtitle="Manage your credit card portfolio and track your benefits." 
            />
            {renderContent()}
          </Stack>
        </Container>
        <SpeedDial
          ariaLabel="Card Actions"
          sx={{
            position: "fixed",
            // Above the analytics notice while that's shown
            bottom: {
              xs: "calc(var(--consent-banner-space, 0px) + 80px)",
              sm: "calc(var(--consent-banner-space, 0px) + 100px)",
            },
            right: { xs: 16, sm: 24 },
          }}
          icon={<SpeedDialIcon openIcon={<AddIcon />} />}
          onOpen={() =>
            trackEvent("speed_dial_opened", { cards_count: cards.length })
          }
          onClose={() =>
            trackEvent("speed_dial_closed", { cards_count: cards.length })
          }
        >
          <SpeedDialAction
            key="add"
            icon={<AddIcon />}
            slotProps={{ tooltip: { title: "Add New Card" } }}
            onClick={() => handleOpenAddDialog()}
          />
          {cards.length > 0 && (
            <SpeedDialAction
              key="share"
              icon={<ShareIcon />}
              slotProps={{ tooltip: { title: "Share Collection" } }}
              onClick={handleOpenShareDialog}
            />
          )}
        </SpeedDial>
        <AddCardDialog
          open={isAddCardDialogOpen}
          cards={hasLoaded ? cards : null}
          onClose={(added) => {
            setIsAddCardDialogOpen(false);
            trackEvent("add_card_dialog_closed", { cards_count: cards.length });
            if (added.length > 0) showCardsAdded(added);
          }}
          onAddCard={handleAddCard}
        />
        <ShareDialog
          open={shareDialogOpen}
          onClose={() => {
            setShareDialogOpen(false);
            trackEvent("share_dialog_closed", { cards_count: cards.length });
          }}
          getPicture={getSharePicture}
          onResult={trackShare}
        />
        <CardDetailsModal
          open={Boolean(openedCard)}
          card={openedCard}
          onClose={() => setOpenedCard(null)}
          onSave={handleUpdateCard}
          onDelete={handleDeleteCard}
        />
        {alert.open && (
          <Alert
            severity={alert.severity}
            onClose={closeAlert}
            action={(addedCard || alert.removed || alert.support) && (
              <>
                {alert.removed && (
                  <Button color="inherit" size="small" sx={{ whiteSpace: "nowrap" }} onClick={() => handleUndoRemove(alert.removed)}>
                    {alert.removed.undoFailed ? "Try again" : "Undo"}
                  </Button>
                )}
                {addedCard && !alert.removed && (
                  <Button
                    color="inherit"
                    size="small"
                    onClick={() => {
                      closeAlert();
                      setOpenedCard(addedCard);
                    }}
                  >
                    Add details
                  </Button>
                )}
                {alert.support && <SupportAction subject="Couldn't add a card" details={alert.support} />}
                <IconButton aria-label="Close" color="inherit" size="small" onClick={closeAlert}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </>
            )}
            sx={{
              position: "fixed",
              bottom: "calc(var(--consent-banner-space, 0px) + 24px)",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: theme.zIndex.snackbar,
              maxWidth: "90%",
              width: "auto",
              boxShadow: theme.shadows[8],
            }}
          >
            {alert.message}
          </Alert>
        )}
        <Footer />
      </Box>
    </m.div>
  );
}

export default MyCardsPage;
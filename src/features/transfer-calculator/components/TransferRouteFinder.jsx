// src/features/transfer-calculator/components/TransferRouteFinder.jsx
"use client";

import { calculationErrorMessage, calculationSupport } from "@/core/utils/apiErrors";
import RowsSkeleton from "@/shared/components/ui/RowsSkeleton";
import SupportAction from "@/shared/components/ui/SupportAction";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  InputAdornment,
  ListSubheader,
  MenuItem,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import {
  AccessTime as AccessTimeIcon,
  Flight as FlightIcon,
  Hotel as HotelIcon,
  SwapHoriz as SwapHorizIcon,
} from "@mui/icons-material";
import { useAuth } from "@/core/providers/AuthContext";
import { useRegion } from "@/core/providers/RegionContext";
import { useRegionRequests } from "@/core/hooks/useRegionRequests";
import { fetchTransferPrograms, findTransferRoutes } from "@/core/services/api";
import useUsageLimit from "@/core/hooks/useUsageLimit";
import { RateLimitedFeature } from "@/core/services/usageLimitService";
import LimitReachedCard from "@/shared/components/ui/LimitReachedCard";
import { useAnalytics } from "@/core/hooks/useAnalytics";
import { getUserCardsShared } from "@/core/services/userCards";
import { loadPointsBalances, savePointsBalance } from "@/core/utils/pointsBalances";
import { bankDisplayName } from "@/core/utils/bankNames";
import { findMyCardRoutes } from "../myCardRoutes";
import MyCardBalances from "./MyCardBalances";

const CATEGORY_LABELS = { airline: "Airlines", hotel: "Hotels", other: "Other Programs" };
const MAX_CARDS_SHOWN = 6;

const categoryIcon = (category, props) => {
  if (category === "airline") return <FlightIcon {...props} />;
  if (category === "hotel") return <HotelIcon {...props} />;
  return <SwapHorizIcon {...props} />;
};

const formatNumber = (value) => new Intl.NumberFormat().format(value);

const cardNames = (cards) => cards.map((card) => `${bankDisplayName(card.bank)} ${card.cardName}`).join(", ");

/** target: set for a search over the user's own cards, to show what their balance gives. */
const RouteCard = ({ route, target }) => {
  const extraCards = route.cards.length - MAX_CARDS_SHOWN;
  return (
    <Paper elevation={2} sx={{ p: 2, borderRadius: 2 }}>
      <Stack spacing={1.5}>
        <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
          <Box>
            <Typography variant="body1" sx={{ fontWeight: "bold" }}>
              {route.source}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {[route.source_currency, ...route.route].join(" → ")}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
            <Chip size="small" label={route.ratio} color="primary" variant="outlined" />
            <Chip
              size="small"
              label={route.is_direct ? "Direct" : `Via ${route.route.length - 1} program${route.route.length > 2 ? "s" : ""}`}
              color={route.is_direct ? "success" : "default"}
              variant="outlined"
            />
          </Stack>
        </Box>

        {typeof route.target_points_received === "number" && (
          <Typography variant="body1" data-clarity-mask="true">
            Your {formatNumber(route.points_available)} points give{" "}
            <Typography component="span" sx={{ fontWeight: "bold" }}>
              {formatNumber(route.target_points_received)} {target}
            </Typography>
          </Typography>
        )}

        {/* One of the user's own cards is already named above */}
        {!target && route.cards.length > 0 && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
            {route.cards.slice(0, MAX_CARDS_SHOWN).map((card) => (
              <Chip key={card} size="small" label={card} />
            ))}
            {extraCards > 0 && <Chip size="small" variant="outlined" label={`+${extraCards} more`} />}
          </Box>
        )}

        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
          {route.points_needed !== null && route.points_needed !== undefined && (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Points needed:{" "}
              <Typography component="span" sx={{ fontWeight: "bold" }}>
                {formatNumber(route.points_needed)} {route.source_currency}
              </Typography>
            </Typography>
          )}
          {route.minimum_points && (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Minimum transfer: {formatNumber(route.minimum_points)}
            </Typography>
          )}
          <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <AccessTimeIcon fontSize="small" color="action" />
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {route.transfer_time_display}
            </Typography>
          </Box>
        </Box>

        {route.notes && (
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {route.notes}
          </Typography>
        )}
      </Stack>
    </Paper>
  );
};

/** The total from the user's own balances, and the cards that add nothing to it. */
const MyCardsSummary = ({ result }) => {
  const { target, target_points: wanted, received, shortfall, noRoute, notSearched, error, support, routes } = result;
  const total = received !== null && `${formatNumber(received)} ${target}`;
  return (
    <Stack spacing={2}>
      {received !== null && (
        <Alert data-clarity-mask="true" severity={shortfall === null ? "info" : shortfall === 0 ? "success" : "warning"}>
          {shortfall === null && `Your balances together give ${total}.`}
          {shortfall === 0 && `You have enough: your balances together give ${total}, and you need ${formatNumber(wanted)}.`}
          {shortfall > 0 && `Your balances together give ${total}. You need ${formatNumber(wanted)}, so you're ${formatNumber(shortfall)} short.`}
        </Alert>
      )}
      {received === null && routes.length > 0 && (
        <Alert severity="info">Add your points to the cards below to see what they give and whether it&apos;s enough.</Alert>
      )}
      {notSearched.length > 0 && (
        <Alert severity="warning" action={support && <SupportAction subject="Transfer routes problem" details={support} />}>
          {calculationErrorMessage(error, "The search stopped early.")} Not searched, so not counted: {cardNames(notSearched)}.
        </Alert>
      )}
      {noRoute.length > 0 && (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          No route to {target}: {cardNames(noRoute)}.
        </Typography>
      )}
    </Stack>
  );
};

/**
 * "Who transfers to…": pick a target program and list every card and points
 * balance in the region that can reach it, with route, ratio, points and time.
 * "My cards" searches only the user's saved cards and adds up their own balances.
 */
const TransferRouteFinder = () => {
  const { region, isInitialized } = useRegion();
  const { user, isAuthenticated } = useAuth();
  const uid = user?.uid;
  const { canUse } = useUsageLimit(RateLimitedFeature.TRANSFERS);
  const [limitOpen, setLimitOpen] = useState(false);
  const startRequest = useRegionRequests();
  const { trackButtonClick } = useAnalytics();

  const [programs, setPrograms] = useState([]);
  const [isLoadingPrograms, setIsLoadingPrograms] = useState(false);
  const [target, setTarget] = useState(null);
  const [targetPoints, setTargetPoints] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null); // { message, support }

  const [view, setView] = useState("all"); // "all" | "mine"
  const [myCards, setMyCards] = useState(null); // null until loaded
  const [myCardsFailed, setMyCardsFailed] = useState(false);
  const [balances, setBalances] = useState({});
  const mine = view === "mine";

  // Counts searches, so an answer to an earlier question is dropped
  const searchId = useRef(0);
  const clearResult = useCallback(() => {
    searchId.current += 1;
    setResult(null);
    setIsSearching(false);
  }, []);

  useEffect(() => {
    if (!isInitialized || !isAuthenticated()) return;
    let cancelled = false;
    setIsLoadingPrograms(true);
    setPrograms([]);
    setTarget(null);
    clearResult();
    fetchTransferPrograms()
      // Only programs something in this region can transfer to
      .then((list) => {
        if (!cancelled) setPrograms(Array.isArray(list) ? list.filter((program) => program.reachable) : []);
      })
      .catch(() => {
        if (!cancelled) setError({ message: "Could not load transfer programs. Please try again." });
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPrograms(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isInitialized, region, isAuthenticated, clearResult]);

  // Another account or country: its own cards and balances, and nothing left on screen from before
  useEffect(() => {
    setMyCards(null);
    setMyCardsFailed(false);
    setBalances(uid && region ? loadPointsBalances(uid, region) : {});
    clearResult();
  }, [uid, region, clearResult]);

  useEffect(() => {
    if (!mine || !uid || !region || myCards || myCardsFailed) return;
    let cancelled = false;
    getUserCardsShared(uid, region)
      .then((cards) => {
        if (!cancelled) setMyCards(cards);
      })
      .catch(() => {
        if (!cancelled) setMyCardsFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [mine, uid, region, myCards, myCardsFailed]);

  const handleBalanceChange = (cardId, points) => {
    setBalances(savePointsBalance(uid, region, cardId, points));
    clearResult();
  };

  const handleSearch = async () => {
    if (!target || (mine && !myCards?.length)) return;
    if (!canUse) {
      setLimitOpen(true);
      return;
    }

    setIsSearching(true);
    const isOtherRegion = startRequest();
    searchId.current += 1;
    const thisSearch = searchId.current;
    const isStale = () => isOtherRegion() || searchId.current !== thisSearch;
    setError(null);
    setResult(null);
    trackButtonClick("find_transfer_routes", { target: target.name, region, view });
    const search = (data) => findTransferRoutes(data, region.toLowerCase());

    try {
      const data = mine
        ? await findMyCardRoutes({
            cards: myCards,
            balances,
            target: target.name,
            targetPoints: Number(targetPoints),
            search,
            isStale,
          })
        : await search({
            target: target.name,
            ...(Number(targetPoints) > 0 && { target_points: Number(targetPoints) }),
          });
      if (isStale()) return;
      // My cards: a later part of the search can fail while the earlier results still count
      setResult({ ...data, support: calculationSupport(data.error) });
      if (data.error?.limitReached) setLimitOpen(true);
    } catch (err) {
      if (isStale()) return;
      if (err.limitReached || err.response?.data?.code === "FEATURE_LIMIT_EXCEEDED") setLimitOpen(true);
      else {
        setError({
          message: calculationErrorMessage(err, "Could not find transfer routes. Please try again."),
          support: calculationSupport(err),
        });
      }
    } finally {
      if (!isStale()) setIsSearching(false);
    }
  };

  return (
    <Paper elevation={2} sx={{ p: { xs: 2, sm: 4 }, borderRadius: 2 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h5" gutterBottom>
            Who Transfers To…
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Pick an airline, hotel or rewards program to see every card and points currency that can
            transfer to it, directly or through another program. Choose My cards to see how far your own
            points get you.
          </Typography>
        </Box>

        {!isAuthenticated() ? (
          <Alert severity="warning">Please sign in to find transfer routes.</Alert>
        ) : (
          <>
            <ToggleButtonGroup
              exclusive
              fullWidth
              color="primary"
              value={view}
              onChange={(_, next) => {
                if (!next) return;
                setView(next);
                setError(null);
                clearResult();
              }}
              aria-label="Cards to search"
            >
              <ToggleButton value="all">All cards</ToggleButton>
              <ToggleButton value="mine">My cards</ToggleButton>
            </ToggleButtonGroup>

            <TextField
              select
              fullWidth
              label="Transfer to"
              value={target?.name ?? ""}
              onChange={(event) => {
                setTarget(programs.find((program) => program.name === event.target.value) ?? null);
                clearResult();
              }}
              disabled={isLoadingPrograms || programs.length === 0}
              slotProps={{
                select: { MenuProps: { slotProps: { paper: { sx: { maxHeight: 420 } } } } },
                input: isLoadingPrograms
                  ? { endAdornment: <InputAdornment position="end" sx={{ mr: 3 }}><CircularProgress size={20} /></InputAdornment> }
                  : undefined,
              }}
            >
              {/* Grouped dropdown: Airlines, Hotels, Other Programs */}
              {Object.entries(CATEGORY_LABELS).flatMap(([category, label]) => {
                const group = programs.filter((program) => program.category === category);
                if (group.length === 0) return [];
                return [
                  <ListSubheader key={`header-${category}`}>{label}</ListSubheader>,
                  ...group.map((program) => (
                    <MenuItem key={program.name} value={program.name} sx={{ gap: 1.5 }}>
                      {categoryIcon(program.category, { fontSize: "small", color: "action" })}
                      <Box sx={{ flexGrow: 1 }}>
                        {program.name}
                        {program.brand_name && program.brand_name !== program.name && (
                          <Typography component="span" variant="caption" sx={{ color: "text.secondary", ml: 1 }}>
                            {program.brand_name}
                          </Typography>
                        )}
                      </Box>
                      {program.iata && <Chip size="small" label={program.iata} />}
                    </MenuItem>
                  )),
                ];
              })}
            </TextField>

            <TextField
              fullWidth
              label="Points or miles you need (optional)"
              type="number"
              value={targetPoints}
              onChange={(event) => setTargetPoints(event.target.value)}
              slotProps={{
                input: {
                  startAdornment: <InputAdornment position="start">Pts</InputAdornment>,
                  inputProps: { min: 1, step: 1000 },
                },
              }}
            />

            {mine && (
              <MyCardBalances
                cards={myCards}
                error={myCardsFailed}
                onRetry={() => setMyCardsFailed(false)}
                balances={balances}
                onBalanceChange={handleBalanceChange}
              />
            )}

            <Button
              variant="contained"
              onClick={handleSearch}
              disabled={!target || isSearching || !isInitialized || (mine && !myCards?.length)}
              sx={{ height: 48 }}
            >
              {isSearching ? <CircularProgress size={24} color="inherit" /> : "Find Transfer Routes"}
            </Button>
          </>
        )}

        {error && (
          <Alert
            severity="error"
            action={error.support && (
              <SupportAction subject="Transfer routes problem" details={error.support} onClose={() => setError(null)} />
            )}
          >
            {error.message}
          </Alert>
        )}
        {isSearching && !result && <RowsSkeleton label="Finding transfer routes" />}
        <LimitReachedCard
          feature={RateLimitedFeature.TRANSFERS}
          open={limitOpen}
          onDismiss={() => setLimitOpen(false)}
        />

        {result && (
          <Stack spacing={2}>
            <Typography variant="h6">
              {result.routes.length} way{result.routes.length === 1 ? "" : "s"} to get {result.target}
              {result.target_points ? ` (${formatNumber(result.target_points)})` : ""}
            </Typography>
            {mine && <MyCardsSummary result={result} />}
            {result.routes.length === 0 ? (
              <Alert severity="info">
                {mine
                  ? `None of ${result.notSearched.length > 0 ? "the cards searched" : "your cards"} can transfer to ${result.target}.`
                  : `No card or program in this region transfers to ${result.target}.`}
              </Alert>
            ) : (
              result.routes.map((route) => (
                <RouteCard
                  key={`${route.source}|${route.cards.join(",")}|${route.ratio}`}
                  route={route}
                  target={mine ? result.target : undefined}
                />
              ))
            )}
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Ratio &quot;3:1&quot; means 3 of your points give 1 {result.target} point (before bonuses).
              {!mine && " Cards are grouped when they transfer at the same rate."}
            </Typography>
          </Stack>
        )}
      </Stack>
    </Paper>
  );
};

export default TransferRouteFinder;

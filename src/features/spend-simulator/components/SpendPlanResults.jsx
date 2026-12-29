"use client";

import { useState } from "react";
import {
  Alert,
  Box,
  Link as MuiLink,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { formatRegionMoney, getRegionConfig } from "@/core/config/regions";
import { getCurrencySymbol } from "@/core/utils/currency";
import { cardPath } from "@/core/utils/slug";
import Link from "@/shared/components/NextLink";
import { cardKey, suggestCards, summarizePlan } from "../spendPlan";

const MAX_SUGGESTIONS = 5;

const nameOf = ({ bank, cardName }) => `${bank} ${cardName}`;

const feeText = (fee, region) => {
  if (fee === null) return "Annual fee not known";
  return fee === 0 ? "No annual fee" : `${formatRegionMoney(fee, region)} annual fee`;
};

const incomeText = (income, region) => {
  if (income === null) return "Income requirement not known";
  return income === 0 ? "No income requirement" : `Needs ${formatRegionMoney(income, region)} income a year`;
};

function PlanTable({ id, title, columns, children }) {
  return (
    <Box component="section" aria-labelledby={id} sx={{ mt: 4 }}>
      <Typography id={id} variant="h6" component="h3" sx={{ mb: 1 }}>{title}</Typography>
      {/* Scrolls sideways on phones, so it must be reachable by keyboard */}
      <TableContainer component={Paper} variant="outlined" tabIndex={0} role="region" aria-labelledby={id}>
        <Table size="small">
          <TableHead>
            <TableRow>
              {columns.map((label, i) => (
                <TableCell key={label} component="th" scope="col" align={i === columns.length - 1 ? "right" : "left"} sx={{ fontWeight: 700 }}>
                  {label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>{children}</TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}

/**
 * plan: { entries (see summarizePlan, own and suggested cards together), ownKeys: Set of the
 * visitor's cards, candidates: the suggested ones, asked: whether an income was given,
 * missing: labels of categories that couldn't be compared }
 */
export default function SpendPlanResults({ plan, region }) {
  const [metric, setMetric] = useState("value");
  const { categories, cards, spend, total } = summarizePlan(
    plan.entries.map((entry) => ({ ...entry, results: entry.results.filter((r) => plan.ownKeys.has(cardKey(r))) })),
    metric
  );
  const hasOwn = plan.ownKeys.size > 0;
  const suggestions = suggestCards(plan.entries, plan.ownKeys, plan.candidates, metric).slice(0, MAX_SUGGESTIONS);
  const { locale } = getRegionConfig(region);

  const worth = (amount) =>
    metric === "miles"
      ? `${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(amount)} miles`
      : formatRegionMoney(amount, region);
  const [top] = cards;
  const extra = total - (top?.total ?? 0);

  return (
    <Paper elevation={2} sx={{ p: { xs: 2, sm: 4 }, borderRadius: 2 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 2, mb: 2 }}>
        <Typography variant="h5" component="h2">Your plan</Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={metric}
          onChange={(_, next) => next && setMetric(next)}
          aria-label="Compare by"
        >
          <ToggleButton value="value">Value ({getCurrencySymbol(region)})</ToggleButton>
          <ToggleButton value="miles">Miles</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {plan.missing.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Not included, because they couldn&apos;t be compared: {plan.missing.join(", ")}.
        </Alert>
      )}

      {hasOwn && <Box aria-live="polite">
        {total > 0 ? (
          <Typography>
            Using the best card for each category, {formatRegionMoney(spend, region)} of spending earns about{" "}
            <strong>{worth(total)} a month</strong>
            {extra >= 1
              ? `, ${worth(extra)} more than using only your ${nameOf(top)}.`
              : `. Your ${nameOf(top)} earns that on its own.`}
          </Typography>
        ) : (
          <Typography>
            {metric === "miles"
              ? "None of your cards earn miles on this spending."
              : "None of your cards earn rewards with a cash value on this spending. Try Miles."}
          </Typography>
        )}
      </Box>}

      {plan.asked && (suggestions.length > 0 ? (
        <PlanTable
          id="plan-suggestions"
          title={hasOwn ? "Cards that could earn you more" : "Cards that could suit you"}
          columns={["Card", metric === "miles" ? "Extra miles a year" : "Extra a year, after the fee"]}
        >
          {suggestions.map((card) => (
            <TableRow key={cardKey(card)}>
              <TableCell component="th" scope="row">
                <MuiLink component={Link} href={cardPath(region, card.bank, card.cardName)}>{nameOf(card)}</MuiLink>
                <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
                  Best for: {card.categories.join(", ")}
                </Typography>
                <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
                  {feeText(card.fee, region)} · {incomeText(card.income, region)}
                </Typography>
              </TableCell>
              <TableCell align="right">{worth(card.yearlyGain)}</TableCell>
            </TableRow>
          ))}
        </PlanTable>
      ) : (
        <Alert severity="info" sx={{ mt: 2 }}>
          {metric === "miles"
            ? "None of the cards we checked for your income would earn more miles on this spending."
            : "None of the cards we checked for your income would earn more than their fee on this spending."}
        </Alert>
      ))}

      {hasOwn && <PlanTable id="plan-categories" title="Which card to use" columns={["Category", "Best card", "Earns"]}>
        {categories.map(({ category, amount, best }) => (
          <TableRow key={category.id}>
            {/* The spend sits under the name, so "Earns" stays on screen on phones */}
            <TableCell component="th" scope="row">
              {category.label}
              <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
                {formatRegionMoney(amount, region)}
              </Typography>
            </TableCell>
            <TableCell sx={best ? undefined : { color: "text.secondary" }}>
              {best ? nameOf(best) : "None of your cards"}
              {best?.rewardText && (
                <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>{best.rewardText}</Typography>
              )}
            </TableCell>
            <TableCell align="right">{worth(best?.worth ?? 0)}</TableCell>
          </TableRow>
        ))}
      </PlanTable>}

      {hasOwn && <PlanTable id="plan-cards" title="If you used only one of your cards" columns={["Card", "Earns in a month"]}>
        {cards.map((card) => (
          <TableRow key={cardKey(card)}>
            <TableCell component="th" scope="row">
              {nameOf(card)}
              {metric === "value" && card.earnsMiles && (
                <Typography variant="caption" component="p" sx={{ color: "text.secondary" }}>
                  Earns miles, which have no cash value here
                </Typography>
              )}
              {card.failed && (
                <Typography variant="caption" component="p" sx={{ color: "error.main" }}>
                  Some categories couldn&apos;t be calculated for this card
                </Typography>
              )}
            </TableCell>
            <TableCell align="right">{worth(card.total)}</TableCell>
          </TableRow>
        ))}
      </PlanTable>}

      <Typography variant="caption" component="p" sx={{ color: "text.secondary", mt: 2 }}>
        An estimate. Each category is worked out as one purchase at a typical merchant, so limits a card shares
        between categories, and minimum monthly spends, may not be reflected. Milestones and welcome offers aren&apos;t
        included, and the totals for your own cards leave out their annual fees. Cards that earn miles directly have no cash value here: compare them under Miles.
        {plan.asked && " Suggestions come from our top cards, not every card. Banks also look at your credit score, age and city, so check with the bank before you apply."}
      </Typography>
    </Paper>
  );
}

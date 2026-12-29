/**
 * Statement and due dates worked out from a card's statement day, with the apps' rules: a day past
 * the end of a month falls on that month's last day, and a bill is due a set number of days after
 * its statement.
 *
 * Every date here is a calendar day, held as midnight UTC, so daylight saving can't move it.
 */
const DAY_MS = 24 * 60 * 60 * 1000;

/** The visitor's own calendar day. */
export const calendarDay = (now = new Date()) =>
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

const addDays = (date, days) => new Date(date.getTime() + days * DAY_MS);

export const daysUntil = (date, today) => Math.round((date - today) / DAY_MS);

/** The statement date, `offset` months from today's month. */
const statementIn = (day, today, offset) => {
    const year = today.getUTCFullYear();
    const month = today.getUTCMonth() + offset;
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    return new Date(Date.UTC(year, month, Math.min(day, lastDay)));
};

// 0 means "not set" in older app builds
export const hasStatementDay = ({ billingDate }) =>
    Number.isInteger(billingDate) && billingDate >= 1 && billingDate <= 31;

/** The first statement date after today. */
export const nextStatement = (day, today) => {
    const thisMonth = statementIn(day, today, 0);
    return thisMonth > today ? thisMonth : statementIn(day, today, 1);
};

/**
 * The next `count` bills due today or later, as [{ statement, due }]. The web can't tell whether a
 * bill was paid, so one whose due date has passed is never shown as overdue.
 */
export const nextBills = (day, dueDays, today, count = 1) => {
    // No date would ever match, and the loop below would never end
    if (!Number.isFinite(day + dueDays)) return [];
    const bills = [];
    // Two months back: a bill can still be open after the next statement (Feb 28 + 30 days)
    for (let offset = -2; bills.length < count; offset += 1) {
        const statement = statementIn(day, today, offset);
        const due = addDays(statement, dueDays);
        if (due >= today) bills.push({ statement, due });
    }
    return bills;
};

/**
 * [{ card, statement, due }], the soonest date first. due is null without the days to it; both are
 * null for a card without a statement day, which goes last.
 */
export const upcomingDates = (cards, dueDaysOf, today) => {
    const soonest = ({ statement, due }) => Math.min(statement ?? Infinity, due ?? Infinity);
    return cards
        .map((card) => {
            if (!hasStatementDay(card)) return { card, statement: null, due: null };
            const dueDays = dueDaysOf(card);
            return {
                card,
                statement: nextStatement(card.billingDate, today),
                due: dueDays ? nextBills(card.billingDate, dueDays, today)[0].due : null,
            };
        })
        // Infinity - Infinity is NaN, which || skips too
        .sort((a, b) => (soonest(a) - soonest(b)) || a.card.cardName.localeCompare(b.card.cardName));
};

/** Due dates as an iCalendar file (RFC 5545), in place of the apps' reminders. No amounts. */
import { cardId } from '@/core/utils/cardValues';
import { bankDisplayName } from '@/core/utils/bankNames';
import { nextBills } from './billingDates';

const BILLS_PER_CARD = 12;
const LINE_BYTES = 75;

const escapeText = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
const dateText = (date) => date.toISOString().slice(0, 10).replaceAll('-', '');

/** A longer line goes on in the next one, after a space. Counted in bytes, never inside a character. */
const fold = (line) => {
    const encoder = new TextEncoder();
    let folded = '';
    let used = 0;
    for (const character of line) {
        const size = encoder.encode(character).length;
        if (used + size > LINE_BYTES) {
            folded += '\r\n ';
            used = 1;
        }
        folded += character;
        used += size;
    }
    return folded;
};

/**
 * Tells accounts apart in event ids without naming them: two people with the same card can add
 * their files to one shared calendar. A plain hash (DJB2): crypto.subtle is missing on http pages.
 */
export const accountTag = (uid) => {
    let hash = 5381;
    for (const character of uid) hash = (hash * 33) ^ character.codePointAt(0);
    return (hash >>> 0).toString(16).padStart(8, '0');
};

/** bills: [{ card, dueDays }]. owner: the account's tag and country. today: from calendarDay. */
export const billsCalendar = (bills, owner, today, now = new Date()) => {
    const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
    const events = bills.flatMap(({ card, dueDays }) =>
        nextBills(card.billingDate, dueDays, today, BILLS_PER_CARD).flatMap(({ statement, due }) => {
            const title = escapeText(`${bankDisplayName(card.bank)} ${card.cardName} bill due`);
            const days = dueDays === 1 ? '1 day' : `${dueDays} days`;
            // By statement month: adding a newer file can update an event instead of repeating it
            const id = encodeURIComponent(`${owner}_${cardId(card)}_${dateText(statement).slice(0, 6)}`);
            return [
                'BEGIN:VEVENT',
                `UID:bill-${id}@ccreward.app`,
                `DTSTAMP:${stamp}`,
                `DTSTART;VALUE=DATE:${dateText(due)}`,
                `SUMMARY:${title}`,
                `DESCRIPTION:${escapeText(`Worked out from your statement day (${card.billingDate}) and ${days} to pay. Check the date on your statement.`)}`,
                'TRANSP:TRANSPARENT',
                'BEGIN:VALARM',
                'ACTION:DISPLAY',
                `DESCRIPTION:${title}`,
                'TRIGGER:-P2DT15H', // 9 am, 3 days before, like the iOS app's reminder
                'END:VALARM',
                'END:VEVENT',
            ];
        })
    );
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ccreward//Bills//EN', ...events, 'END:VCALENDAR']
        .map((line) => `${fold(line)}\r\n`)
        .join('');
};

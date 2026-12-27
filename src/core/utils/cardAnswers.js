/**
 * The last answer to each card question ("Have you spent over ₹1.5 lakh this month?"), shared by the
 * Calculator and Best Card. Like the apps' CardAnswerMemory: kept only on this device, by country,
 * bank, card and question, until the month ends or the user signs out (AuthContext).
 */
import { removeItemsWithPrefix, safeGetItem, safeSetItem } from './storage';

const PREFIX = 'cardAnswers_';
const storageKey = (uid) => `${PREFIX}${uid}`;
const cardKey = ({ region, bank, cardName }) => `${region}|${bank}|${cardName}`.toLowerCase();

/** "2026-12", in the visitor's own time zone. */
export const currentMonth = (today = new Date()) =>
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;

/** The choices as text: "Yes" can come to mean another amount while its value stays the same. */
const optionsText = ({ options }) => JSON.stringify((options ?? []).map(({ label, value }) => [label, value]));

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

/** This month's { [card key]: { [question name]: { type, label, options, value } } }. */
const loadMonth = (uid) => {
    try {
        const saved = JSON.parse(safeGetItem(storageKey(uid)));
        return saved?.month === currentMonth() && isObject(saved.cards) ? saved.cards : {};
    } catch {
        return {};
    }
};

/**
 * True when the question is asked for this merchant and these answers. questions: all of the
 * card's, because a follow-up isn't asked when the question it depends on isn't.
 */
export const isQuestionAsked = (question, answers, mcc, questions) => {
    const { applicableMCCs, dependsOn } = question;
    if (applicableMCCs?.length && !applicableMCCs.includes(mcc)) return false;
    if (!dependsOn) return true;
    const parents = questions.filter(({ name }) => name === dependsOn.question);
    if (parents.length && !parents.some((parent) => isQuestionAsked(parent, answers, mcc, questions))) return false;
    return dependsOn.question in answers && String(answers[dependsOn.question]) === String(dependsOn.value);
};

/** Only the answers whose question is on the page: a saved one for another merchant must not count. */
export const askedAnswers = (questions, answers, mcc) => {
    const asked = new Set(questions.filter((q) => isQuestionAsked(q, answers, mcc, questions)).map((q) => q.name));
    return Object.fromEntries(Object.entries(answers).filter(([name]) => asked.has(name)));
};

/**
 * { [question name]: value } for the saved answers that still fit: the same question is asked, with
 * the same options.
 */
export const loadCardAnswers = (uid, card, questions) => {
    if (!uid) return {};
    const saved = loadMonth(uid)[cardKey(card)];
    if (!isObject(saved)) return {};
    const answers = {};
    for (const question of questions) {
        const { name, type, label, options } = question;
        const answer = Object.hasOwn(saved, name) ? saved[name] : null;
        if (!answer || answer.type !== type || answer.label !== label) continue;
        if (answer.options !== optionsText(question)) continue;
        // The option as it's sent now
        const option = options?.find(({ value }) => String(value) === String(answer.value));
        if (option) answers[name] = option.value;
    }
    return answers;
};

/**
 * Save the answer just picked; an empty one (null, undefined, "") forgets it. Starts from what is
 * stored, so an answer given in another tab is kept.
 */
export const saveCardAnswer = (uid, card, question, value) => {
    if (!uid) return;
    const cards = loadMonth(uid);
    const { [question.name]: _old, ...answers } = cards[cardKey(card)] ?? {};
    if (value !== null && value !== undefined && value !== '') {
        answers[question.name] = {
            type: question.type, label: question.label, options: optionsText(question), value,
        };
    }
    safeSetItem(storageKey(uid), JSON.stringify({
        month: currentMonth(),
        cards: { ...cards, [cardKey(card)]: answers },
    }));
};

export const clearCardAnswers = () => removeItemsWithPrefix(PREFIX);

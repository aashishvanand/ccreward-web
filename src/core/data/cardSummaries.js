// Public card facts per region (fees, lounges, ...). Server only: large.
import cardSummaryIN from '../../data/cardSummary_in.json';
import cardSummarySG from '../../data/cardSummary_sg.json';
import { perRegion } from './perRegion.js';

export const CARD_SUMMARIES = perRegion('cardSummary', { in: cardSummaryIN, sg: cardSummarySG });

// Issuers and their card names per region. Server and Worker only: every card name is in here.
import cardsIN from '../../data/cards_in.json';
import cardsSG from '../../data/cards_sg.json';
import { perRegion } from './perRegion.js';

export const CARDS = perRegion('cards', { in: cardsIN, sg: cardsSG });

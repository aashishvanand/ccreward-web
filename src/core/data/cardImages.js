// Card art per region. Server only: large.
import cardImagesIN from '../../data/cardImages_in.json';
import cardImagesSG from '../../data/cardImages_sg.json';
import { perRegion } from './perRegion.js';

export const CARD_IMAGES = perRegion('cardImages', { in: cardImagesIN, sg: cardImagesSG });

// Bank logos per region. Small enough for client components.
import bankImagesIN from '../../data/bankImages_in.json';
import bankImagesSG from '../../data/bankImages_sg.json';
import { perRegion } from './perRegion.js';

export const BANK_IMAGES = perRegion('bankImages', { in: bankImagesIN, sg: bankImagesSG });

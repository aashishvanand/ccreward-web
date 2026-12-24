// Category rankings per region, as published. Pages use resolveCategories() on them.
import cardCategoriesIN from '../../data/cardCategories_in.json';
import cardCategoriesSG from '../../data/cardCategories_sg.json';
import { perRegion } from './perRegion.js';

export const CARD_CATEGORIES = perRegion('cardCategories', { in: cardCategoriesIN, sg: cardCategoriesSG });

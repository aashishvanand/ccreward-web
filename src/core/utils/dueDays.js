/** How many days after its statement each card's bill is due. The apps keep theirs on the device too. */
import { createCardValues } from './cardValues';

export const MAX_DUE_DAYS = 30; // as in the iOS app; banks give 15 to 25

export const {
    load: loadDueDays,
    save: saveDueDays,
    clear: clearDueDays,
} = createCardValues('dueDays_', (days) => Number.isInteger(days) && days >= 1 && days <= MAX_DUE_DAYS);

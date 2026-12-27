/** Points balances the user types in for their own cards. The apps keep theirs on the device too. */
import { createCardValues } from './cardValues';

export const {
    load: loadPointsBalances,
    save: savePointsBalance,
    clear: clearPointsBalances,
} = createCardValues('pointsBalances_', (points) => Number.isFinite(points) && points >= 0);

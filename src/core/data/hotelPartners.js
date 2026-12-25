// Hotel transfer partners per region.
import hotelIN from '../../data/transfer_hotel_in.json';
import hotelSG from '../../data/transfer_hotel_sg.json';
import { perRegion } from './perRegion.js';

export const HOTEL_PARTNERS = perRegion('transfer_hotel', { in: hotelIN, sg: hotelSG });

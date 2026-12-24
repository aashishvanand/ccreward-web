// Airline transfer partners per region.
import airlineIN from '../../data/transfer_airline_in.json';
import airlineSG from '../../data/transfer_airline_sg.json';
import { perRegion } from './perRegion.js';

export const AIRLINE_PARTNERS = perRegion('transfer_airline', { in: airlineIN, sg: airlineSG });

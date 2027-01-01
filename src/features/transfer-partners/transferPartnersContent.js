import { regionName } from "@/core/config/regions";
import { AIRLINE_PARTNERS } from "@/core/data/airlinePartners";
import { HOTEL_PARTNERS } from "@/core/data/hotelPartners";
import { bankDisplayName } from "@/core/utils/bankNames";
import { bankPath } from "@/core/utils/slug";
import { getBanks, getPrograms } from "./partners";

// Everything the transfer partners page says. Names and counts come from the data.

const and = new Intl.ListFormat("en");
const names = (banks) => and.format(banks.map(({ bank }) => bankDisplayName(bank)));
const programLabel = ({ name, airline }) => (airline && !name.startsWith(airline) ? `${airline} ${name}` : name);

const withBankLinks = (region, programs) =>
  programs.map(({ name, airline, banks }) => ({
    name,
    airline,
    banks: banks
      .map(({ bank, currencies }) => ({ name: bankDisplayName(bank), url: bankPath(region, bank), currencies }))
      .sort((a, b) => a.name.localeCompare(b.name, "en")),
  }));

function buildQuestions(country, airlines, hotels, banks) {
  const [topAirline] = airlines;
  const [topHotel] = hotels;
  const most = banks[0].airlines.length + banks[0].hotels.length;
  const leaders = banks.filter((b) => b.airlines.length + b.hotels.length === most);
  const single = airlines.filter((p) => p.banks.length === 1);

  return [
    [
      `Which banks in ${country} transfer points to ${programLabel(topAirline)}?`,
      `${names(topAirline.banks)}. No other airline program is reached by more banks in ${country}.`,
    ],
    [
      `Which bank in ${country} has the most transfer partners?`,
      `${names(leaders)}, with ${banks[0].airlines.length} airline and ${banks[0].hotels.length} hotel programs${leaders.length > 1 ? " each" : ""}. Not every card from a bank can use all of them.`,
    ],
    [
      `Which banks in ${country} transfer points to ${topHotel.name}?`,
      `${names(topHotel.banks)}.`,
    ],
    single.length > 0 && [
      `Which airline programs can only be reached through one bank in ${country}?`,
      `${and.format(single.map((p) => `${programLabel(p)} (${bankDisplayName(p.banks[0].bank)})`))}.`,
    ],
  ].filter(Boolean);
}

/** Plain data: it crosses the client boundary. */
export function buildTransferPartnersPage(region) {
  const country = regionName(region);
  const airlines = getPrograms(AIRLINE_PARTNERS[region]);
  const hotels = getPrograms(HOTEL_PARTNERS[region]);
  const banks = getBanks(airlines, hotels);

  return {
    heading: `Credit Card Transfer Partners in ${country}`,
    title: `Credit Card Points Transfer Partners in ${country}`,
    description: `See which banks in ${country} let you transfer credit card points to ${airlines[0].name}, ${airlines[1].name}, ${hotels[0].name} and other airline and hotel programs.`,
    lead: `Credit cards from ${banks.length} banks in ${country} can earn or transfer points into ${airlines.length} airline and ${hotels.length} hotel programs. ${airlines[0].name} is the most widely available: ${airlines[0].banks.length === banks.length ? "all" : `${airlines[0].banks.length} of the`} ${banks.length} banks reach it.`,
    airlines: withBankLinks(region, airlines),
    hotels: withBankLinks(region, hotels),
    banks: banks.map(({ bank, ...row }) => ({ ...row, name: bankDisplayName(bank), url: bankPath(region, bank) })),
    questions: buildQuestions(country, airlines, hotels, banks),
  };
}

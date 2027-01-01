// Which banks' points reach which airline and hotel programs, from transfer_airline_<region>.json and
// transfer_hotel_<region>.json. Also imported by the sitemap and llms.txt scripts, so keep it free of
// aliases and dependencies. The files have no ratios: those stay in the signed-in calculator.

const list = (value) => (Array.isArray(value) ? value : [value]);

// Airline codes as used in the program names, "(SQ) - KrisFlyer"
const AIRLINES = {
  "6E": "IndiGo",
  AC: "Air Canada",
  AF: "Air France-KLM",
  AI: "Air India",
  AK: "AirAsia",
  AV: "Avianca",
  AY: "Finnair",
  BA: "British Airways",
  BR: "EVA Air",
  CX: "Cathay Pacific",
  EK: "Emirates",
  ET: "Ethiopian Airlines",
  EY: "Etihad Airways",
  G9: "Air Arabia",
  HU: "Hainan Airlines",
  JL: "Japan Airlines",
  LH: "Lufthansa",
  MH: "Malaysia Airlines",
  QF: "Qantas",
  QR: "Qatar Airways",
  SG: "SpiceJet",
  SQ: "Singapore Airlines",
  SV: "Saudia",
  TG: "Thai Airways",
  TK: "Turkish Airlines",
  UA: "United Airlines",
  VN: "Vietnam Airlines",
  VS: "Virgin Atlantic",
};

function parseProgram(key) {
  const [, code, name] = key.match(/^\(([A-Z0-9]{2})\)\s*-\s*(.+)$/) ?? [null, null, key];
  return { name, airline: AIRLINES[code] ?? null };
}

/** [{ name, airline, banks: [{ bank, currencies }] }], the programs most banks reach first. */
export function getPrograms(partners = {}) {
  return Object.entries(partners)
    .map(([key, entries]) => ({
      ...parseProgram(key),
      banks: list(entries).map(({ bank, currency }) => ({ bank, currencies: list(currency) })),
    }))
    .sort((a, b) => b.banks.length - a.banks.length || a.name.localeCompare(b.name, "en"));
}

/** [{ bank, currencies, airlines, hotels }] (program names), the banks with most programs first. */
export function getBanks(airlinePrograms, hotelPrograms) {
  const banks = new Map();
  const add = (programs, kind) => {
    for (const program of programs) {
      for (const { bank, currencies } of program.banks) {
        if (!banks.has(bank)) banks.set(bank, { bank, currencies: new Set(), airlines: [], hotels: [] });
        const row = banks.get(bank);
        currencies.forEach((c) => row.currencies.add(c));
        row[kind].push(program.name);
      }
    }
  };
  add(airlinePrograms, "airlines");
  add(hotelPrograms, "hotels");

  const total = (row) => row.airlines.length + row.hotels.length;
  return [...banks.values()]
    .map((row) => ({ ...row, currencies: [...row.currencies].sort((a, b) => a.localeCompare(b, "en")) }))
    .sort((a, b) => total(b) - total(a) || a.bank.localeCompare(b.bank, "en"));
}

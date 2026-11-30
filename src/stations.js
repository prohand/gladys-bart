// -----------------------------------------------------------------------------
// The BART stations, as listed by the BART API (`stn.aspx?cmd=stns`).
//
// The 4-letter abbreviation is the id BART gives each station: it is the
// `platformId` of the station devices, so it must never change. The manifest
// repeats this list in the `stations` config field and in the `destination`
// filters (test/manifest.test.js keeps them in sync).
// -----------------------------------------------------------------------------

export const STATIONS = [
  { abbr: '12TH', name: '12th St./Oakland City Center' },
  { abbr: '16TH', name: '16th St./Mission' },
  { abbr: '19TH', name: '19th St./Oakland' },
  { abbr: '24TH', name: '24th St./Mission' },
  { abbr: 'ANTC', name: 'Antioch' },
  { abbr: 'ASHB', name: 'Ashby' },
  { abbr: 'BALB', name: 'Balboa Park' },
  { abbr: 'BAYF', name: 'Bay Fair' },
  { abbr: 'BERY', name: 'Berryessa/North San Jose' },
  { abbr: 'CAST', name: 'Castro Valley' },
  { abbr: 'CIVC', name: 'Civic Center/UN Plaza' },
  { abbr: 'COLS', name: 'Coliseum' },
  { abbr: 'COLM', name: 'Colma' },
  { abbr: 'CONC', name: 'Concord' },
  { abbr: 'DALY', name: 'Daly City' },
  { abbr: 'DBRK', name: 'Downtown Berkeley' },
  { abbr: 'DUBL', name: 'Dublin/Pleasanton' },
  { abbr: 'DELN', name: 'El Cerrito del Norte' },
  { abbr: 'PLZA', name: 'El Cerrito Plaza' },
  { abbr: 'EMBR', name: 'Embarcadero' },
  { abbr: 'FRMT', name: 'Fremont' },
  { abbr: 'FTVL', name: 'Fruitvale' },
  { abbr: 'GLEN', name: 'Glen Park' },
  { abbr: 'HAYW', name: 'Hayward' },
  { abbr: 'LAFY', name: 'Lafayette' },
  { abbr: 'LAKE', name: 'Lake Merritt' },
  { abbr: 'MCAR', name: 'MacArthur' },
  { abbr: 'MLBR', name: 'Millbrae' },
  { abbr: 'MLPT', name: 'Milpitas' },
  { abbr: 'MONT', name: 'Montgomery St.' },
  { abbr: 'NBRK', name: 'North Berkeley' },
  { abbr: 'NCON', name: 'North Concord/Martinez' },
  { abbr: 'OAKL', name: 'Oakland International Airport (OAK)' },
  { abbr: 'ORIN', name: 'Orinda' },
  { abbr: 'PCTR', name: 'Pittsburg Center' },
  { abbr: 'PITT', name: 'Pittsburg/Bay Point' },
  { abbr: 'PHIL', name: 'Pleasant Hill/Contra Costa Centre' },
  { abbr: 'POWL', name: 'Powell St.' },
  { abbr: 'RICH', name: 'Richmond' },
  { abbr: 'ROCK', name: 'Rockridge' },
  { abbr: 'SBRN', name: 'San Bruno' },
  { abbr: 'SFIA', name: 'San Francisco International Airport (SFO)' },
  { abbr: 'SANL', name: 'San Leandro' },
  { abbr: 'SHAY', name: 'South Hayward' },
  { abbr: 'SSAN', name: 'South San Francisco' },
  { abbr: 'UCTY', name: 'Union City' },
  { abbr: 'WCRK', name: 'Walnut Creek' },
  { abbr: 'WARM', name: 'Warm Springs/South Fremont' },
  { abbr: 'WDUB', name: 'West Dublin/Pleasanton' },
  { abbr: 'WOAK', name: 'West Oakland' },
];

const BY_ABBR = new Map(STATIONS.map((station) => [station.abbr, station]));

/** True when `abbr` is a known BART station abbreviation. */
export function isStation(abbr) {
  return BY_ABBR.has(abbr);
}

/** Full name of a station, or its abbreviation when unknown. */
export function stationName(abbr) {
  return BY_ABBR.get(abbr)?.name ?? abbr;
}

// -----------------------------------------------------------------------------
// BART legacy API client (https://api.bart.gov/docs/overview/index.aspx).
//
// Three read-only calls, all JSON (`json=y`):
//   - etd.aspx?cmd=etd&orig=<abbr>: real-time departures of one station;
//   - bsa.aspx?cmd=bsa: the service advisories of the network;
//   - bsa.aspx?cmd=elev: the elevator status.
//
// The API is a JSON rendering of XML: a list of one element can arrive as a
// plain object, numbers arrive as strings, texts as `{ "#cdata-section": ... }`.
// The parsers below turn that into plain, typed objects.
//
// The API key travels in the query string: it is never logged, and the error
// messages built here never include the URL.
// -----------------------------------------------------------------------------

import { stationName } from './stations.js';

export const BART_API_URL = 'https://api.bart.gov/api';

const REQUEST_TIMEOUT_MS = 10_000;

export class BartApiError extends Error {
  constructor(message) {
    super(message);
    this.name = 'BartApiError';
  }
}

const toArray = (value) => {
  if (value === undefined || value === null || value === '') {
    return [];
  }
  return Array.isArray(value) ? value : [value];
};

const textOf = (value) => {
  if (value && typeof value === 'object') {
    return String(value['#cdata-section'] ?? '').trim();
  }
  return String(value ?? '').trim();
};

const intOf = (value, fallback = 0) => {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? number : fallback;
};

async function request(path, params, apiKey) {
  const url = new URL(`${BART_API_URL}/${path}`);
  for (const [key, value] of Object.entries({ ...params, key: apiKey, json: 'y' })) {
    url.searchParams.set(key, value);
  }
  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch (err) {
    throw new BartApiError(
      `BART API unreachable (${err.name === 'TimeoutError' ? 'timeout' : err.message})`,
    );
  }
  if (!response.ok) {
    throw new BartApiError(`BART API answered HTTP ${response.status}`);
  }
  let body;
  try {
    body = await response.json();
  } catch {
    throw new BartApiError('BART API answered an invalid JSON document');
  }
  const root = body?.root;
  if (!root) {
    throw new BartApiError('BART API answered an unexpected document');
  }
  // Errors come back with HTTP 200 and a `message.error` block, e.g. an
  // invalid key or an unknown station.
  const error = root.message?.error;
  if (error) {
    throw new BartApiError(`BART API error: ${textOf(error.text)} ${textOf(error.details)}`.trim());
  }
  return root;
}

/**
 * Parse one `etd` entry list into departures, the soonest first.
 * Cancelled trains are left out: they will not leave.
 */
export function parseDepartures(station) {
  const departures = [];
  for (const etd of toArray(station?.etd)) {
    for (const estimate of toArray(etd.estimate)) {
      if (estimate.cancelflag === '1') {
        continue;
      }
      departures.push({
        destination: textOf(etd.destination),
        abbreviation: textOf(etd.abbreviation).toUpperCase(),
        // "Leaving" means the train is at the platform, doors closing.
        minutes: estimate.minutes === 'Leaving' ? 0 : intOf(estimate.minutes),
        platform: textOf(estimate.platform),
        direction: textOf(estimate.direction).toLowerCase(),
        line: textOf(estimate.color).toLowerCase(),
        cars: intOf(estimate.length),
        // The API gives the delay in seconds.
        delayMinutes: Math.round(intOf(estimate.delay) / 60),
      });
    }
  }
  return departures.sort((a, b) => a.minutes - b.minutes);
}

/**
 * Real-time departures of one station.
 * @returns {Promise<{ station: string, name: string, departures: object[], updatedAt: Date }>}
 */
export async function fetchDepartures(abbr, apiKey) {
  const root = await request('etd.aspx', { cmd: 'etd', orig: abbr }, apiKey);
  const station = toArray(root.station)[0];
  return {
    station: abbr,
    name: station?.name ? textOf(station.name) : stationName(abbr),
    departures: parseDepartures(station),
    updatedAt: new Date(),
  };
}

// The advisory types BART uses; anything else is reported as "other".
const ADVISORY_TYPES = { DELAY: 'delay', EMERGENCY: 'emergency' };

/** Parse the `bsa` list: an empty network answers a single "No delays" entry. */
export function parseAdvisories(root) {
  const advisories = [];
  for (const bsa of toArray(root?.bsa)) {
    const description = textOf(bsa.description);
    if (!description || /^no delays reported/i.test(description)) {
      continue;
    }
    advisories.push({
      // BART numbers its advisories; fall back on the text for an entry
      // without a number, so the same advisory keeps the same id.
      id: textOf(bsa['@id']) || description,
      type: ADVISORY_TYPES[textOf(bsa.type).toUpperCase()] ?? 'other',
      station: textOf(bsa.station),
      description,
    });
  }
  return advisories;
}

/** Service advisories currently active on the network. */
export async function fetchAdvisories(apiKey) {
  return parseAdvisories(await request('bsa.aspx', { cmd: 'bsa' }, apiKey));
}

/** Elevator status, as a single sentence. */
export async function fetchElevators(apiKey) {
  const root = await request('bsa.aspx', { cmd: 'elev' }, apiKey);
  return toArray(root.bsa)
    .map((bsa) => textOf(bsa.description))
    .filter(Boolean)
    .join(' ');
}

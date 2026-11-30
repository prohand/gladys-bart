// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it for you
// (`gladys.getConfig()`) and notifies you of every change through
// `gladys.onConfigUpdated()`.
//
// This module only provides defaults and normalizes the received object, so the
// rest of the code never has to deal with `undefined` or a mistyped value.
// -----------------------------------------------------------------------------

import { isStation } from './stations.js';

// BART publishes this key for everyone on its developer page
// (https://www.bart.gov/schedules/developers/api): the integration works
// without an account, a personal key is only needed past its quota.
export const PUBLIC_API_KEY = 'MW9S-E7SL-26DU-VV8V';

// Bounds of the numeric fields, mirrored from the manifest.
const ALERT_MINUTES = { min: 1, max: 30 };
const POLL_FREQUENCY = { min: 60, max: 3600 };

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Empty: the public BART key is used.
  api_key: '',
  // Station abbreviations to follow (one Gladys device each).
  stations: ['EMBR'],
  // A `train_approaching` event fires when a train gets this close (minutes).
  alert_minutes: 5,
  // Seconds between two reads of the BART API.
  poll_frequency: 60,
};

function clampNumber(value, fallback, { min, max }) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(number)));
}

// A multi_select arrives as an array; accept a comma-separated string too, so
// a value typed by hand (or an older form) still works.
function normalizeStations(raw) {
  const list = Array.isArray(raw) ? raw : String(raw ?? '').split(',');
  const stations = list
    .map((abbr) => String(abbr).trim().toUpperCase())
    .filter((abbr) => isStation(abbr));
  return [...new Set(stations)];
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    api_key: typeof raw.api_key === 'string' ? raw.api_key.trim() : DEFAULT_CONFIG.api_key,
    stations:
      raw.stations === undefined || raw.stations === null
        ? [...DEFAULT_CONFIG.stations]
        : normalizeStations(raw.stations),
    alert_minutes: clampNumber(raw.alert_minutes, DEFAULT_CONFIG.alert_minutes, ALERT_MINUTES),
    poll_frequency: clampNumber(raw.poll_frequency, DEFAULT_CONFIG.poll_frequency, POLL_FREQUENCY),
  };
}

/** The BART API key to use: the user's own, or the public one. */
export function apiKeyOf(config) {
  return config.api_key || PUBLIC_API_KEY;
}

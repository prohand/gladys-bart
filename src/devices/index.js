// -----------------------------------------------------------------------------
// Device registry.
//
// The devices follow the configuration: one BART network device, plus one
// station device per station the user follows (see src/devices/station.js).
// -----------------------------------------------------------------------------

import { STATIONS } from '../stations.js';
import { buildNetworkDevice } from './network.js';
import { buildStationDevice, stationIds } from './station.js';

/**
 * Build the discovery payload for Gladys: the network, then the stations.
 */
export function buildDiscoveredDevices(gladys, config) {
  return [
    buildNetworkDevice(gladys),
    ...config.stations.map((abbr) => buildStationDevice(gladys, abbr)),
  ];
}

/**
 * The station abbreviation behind a station device external_id (a value of a
 * `"source": "devices"` field), or `undefined` for another device.
 */
export function stationOfDevice(gladys, externalId) {
  return STATIONS.find((station) => stationIds(gladys, station.abbr).device === externalId)?.abbr;
}

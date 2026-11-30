// -----------------------------------------------------------------------------
// Device type: BART STATION
//
// One device per station the user follows, identified by its BART
// abbreviation (e.g. `EMBR`): the id BART gives the station, stable forever.
// Read-only features refreshed by the monitor (src/monitor.js) from the
// real-time departures (ETD).
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import { stationName } from '../stations.js';

export const STATION_DEVICE_TYPE = 'station';

// Feature keys: part of the external ids, never rename one.
export const STATION_FEATURES = {
  NEXT_DEPARTURE: 'next-departure',
  NEXT_DESTINATION: 'next-destination',
  NEXT_DELAY: 'next-delay',
  DEPARTURES: 'departures',
};

// BART reports a delay of a minute or two on most trains: a destination is
// flagged as delayed from this many minutes on.
export const DELAYED_FROM_MINUTES = 3;

// Longest summary published in the `departures` text feature.
const SUMMARY_MAX_LENGTH = 250;

export function stationIds(gladys, abbr) {
  return gladys.externalIds(STATION_DEVICE_TYPE, abbr);
}

const textFeature = (name, externalId) => ({
  name,
  external_id: externalId,
  category: DEVICE_FEATURE_CATEGORIES.TEXT,
  type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
  min: 0,
  max: 0,
  read_only: true,
  has_feedback: false,
  keep_history: false,
});

const minutesFeature = (name, externalId) => ({
  name,
  external_id: externalId,
  category: DEVICE_FEATURE_CATEGORIES.DURATION,
  type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
  unit: DEVICE_FEATURE_UNITS.MINUTES,
  min: 0,
  max: 120,
  read_only: true,
  has_feedback: false,
  keep_history: false,
});

/** Discovery payload of one station device. */
export function buildStationDevice(gladys, abbr) {
  const ids = stationIds(gladys, abbr);
  return {
    name: `BART ${stationName(abbr)}`,
    external_id: ids.device,
    // Refreshed by the integration's own timer (src/monitor.js), at the
    // interval of the config: Gladys does not need to poll it.
    should_poll: false,
    features: [
      minutesFeature('Next departure', ids.feature(STATION_FEATURES.NEXT_DEPARTURE)),
      textFeature('Next destination', ids.feature(STATION_FEATURES.NEXT_DESTINATION)),
      minutesFeature('Next train delay', ids.feature(STATION_FEATURES.NEXT_DELAY)),
      textFeature('Departures', ids.feature(STATION_FEATURES.DEPARTURES)),
    ],
  };
}

/**
 * Group the departures by destination, the soonest first:
 * `[{ destination, abbreviation, minutes: [3, 18, 33], delayed }]`.
 */
export function groupByDestination(departures) {
  const groups = new Map();
  for (const departure of departures) {
    const key = departure.abbreviation || departure.destination;
    if (!groups.has(key)) {
      groups.set(key, {
        destination: departure.destination,
        abbreviation: departure.abbreviation,
        direction: departure.direction,
        line: departure.line,
        minutes: [],
        delayed: false,
      });
    }
    const group = groups.get(key);
    group.minutes.push(departure.minutes);
    group.delayed = group.delayed || departure.delayMinutes >= DELAYED_FROM_MINUTES;
  }
  return [...groups.values()];
}

/** "Antioch 2, 21 min · Richmond 9 min", cut to fit a text state. */
export function departuresSummary(departures) {
  const parts = groupByDestination(departures).map(
    (group) => `${group.destination} ${group.minutes.join(', ')} min`,
  );
  let summary = '';
  for (const part of parts) {
    const next = summary ? `${summary} · ${part}` : part;
    if (next.length > SUMMARY_MAX_LENGTH) {
      break;
    }
    summary = next;
  }
  return summary || '-';
}

/** States of a station device, from a departure board. */
export function stationStates(gladys, board) {
  const ids = stationIds(gladys, board.station);
  const [next] = board.departures;
  return [
    {
      device_feature_external_id: ids.feature(STATION_FEATURES.NEXT_DEPARTURE),
      // No train announced (night): 120, the top of the range, rather than a
      // misleading 0 ("leaving now").
      state: next ? next.minutes : 120,
    },
    {
      device_feature_external_id: ids.feature(STATION_FEATURES.NEXT_DESTINATION),
      text: next ? next.destination : '-',
    },
    {
      device_feature_external_id: ids.feature(STATION_FEATURES.NEXT_DELAY),
      state: next ? next.delayMinutes : 0,
    },
    {
      device_feature_external_id: ids.feature(STATION_FEATURES.DEPARTURES),
      text: departuresSummary(board.departures),
    },
  ];
}

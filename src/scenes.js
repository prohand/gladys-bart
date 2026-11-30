// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`, SDK v0.14+, Gladys 5.1+).
//
// Each handler receives the RESOLVED fields and returns the declared outputs
// (scalars only), readable by the following actions of the scene. Throwing
// fails THIS action only; a scene action is never a condition: the outputs
// (`found`...) let the scene author gate the next actions.
//
// Never fire a scene event as a consequence of a scene action: a scene bound
// to that event would loop through the integration. The monitor refreshes
// below run with `fireEvents: false` for that reason.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { stationOfDevice } from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Next train leaving a station, optionally towards one destination or in
  // one direction — e.g. to say it out loud before leaving home.
  async get_next_train(gladys, { fields, config, monitor }) {
    logger.info(`Scene action get_next_train <- ${fields.station}`);
    const abbr = stationOfDevice(gladys, fields.station);
    if (!abbr) {
      throw new Error('Choose a BART station device');
    }
    const board = await monitor.refreshStation(gladys, config, abbr);
    const next = board.departures.find(
      (departure) =>
        (!fields.destination || departure.abbreviation === fields.destination) &&
        (!fields.direction || departure.direction === fields.direction),
    );
    if (!next) {
      return {
        found: false,
        station_name: board.name,
        destination_name: '',
        minutes: -1,
        platform: '',
        line: '',
        delay_minutes: 0,
      };
    }
    return {
      found: true,
      station_name: board.name,
      destination_name: next.destination,
      minutes: next.minutes,
      platform: next.platform,
      line: next.line,
      delay_minutes: next.delayMinutes,
    };
  },

  // Read BART now instead of waiting for the next cycle; the outputs give the
  // network state to the following actions.
  async refresh(gladys, { config, monitor, onRefreshed }) {
    logger.info('Scene action refresh');
    const { stations, advisories } = await monitor.refresh(gladys, config, { fireEvents: false });
    onRefreshed?.();
    return {
      station_count: stations,
      advisory_count: advisories,
      advisories: monitor.advisories.map((advisory) => advisory.description).join(' / '),
    };
  },
};

// -----------------------------------------------------------------------------
// BART monitor: one refresh cycle reads the BART API, publishes the device
// states and fires the scene triggers.
//
// It also keeps the last data it read (departure boards, advisories, elevator
// status) for the dashboard widget and the scene actions, so they answer
// without another API call when the data is fresh.
//
// Scene triggers (manifest `scene_triggers`) fire on TRANSITIONS only, never
// on the first read after a start: a restart must not replay the current
// situation as if it had just happened.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { fetchAdvisories, fetchDepartures, fetchElevators } from './bart.js';
import { apiKeyOf } from './config.js';
import { networkStates } from './devices/network.js';
import { groupByDestination, stationIds, stationStates } from './devices/station.js';

const logger = createLogger({ name: 'monitor' });

// Scene trigger keys, as declared in the manifest `scene_triggers`.
export const TRIGGERS = {
  TRAIN_APPROACHING: 'train_approaching',
  ADVISORY_POSTED: 'advisory_posted',
  SERVICE_NORMAL: 'service_normal',
  ELEVATOR_STATUS_CHANGED: 'elevator_status_changed',
};

export const SCENE_TRIGGER_KEYS = Object.values(TRIGGERS);

// Re-send an unchanged value this often, so a stable value stays recently
// dated in Gladys.
const STATE_HEARTBEAT_MS = 30 * 60 * 1000;

// Longest text of a scene event value (the core caps them at 1000).
const EVENT_TEXT_MAX_LENGTH = 1000;

const CONNECTION_LOST = {
  en: 'BART API unreachable, check the integration logs.',
  fr: "L'API BART est injoignable, consultez les logs de l'intégration.",
  de: 'BART-API nicht erreichbar, prüfen Sie die Protokolle der Integration.',
  es: 'La API de BART no responde, revise los registros de la integración.',
};

export class BartMonitor {
  /** Last departure board per station abbreviation. */
  boards = new Map();
  /** Active service advisories. */
  advisories = [];
  /** Elevator status sentence. */
  elevators = '';
  /** Date of the last successful network read. */
  updatedAt = null;

  // Trigger memory: what the previous scheduled cycle saw.
  #approach = new Map(); // `${station}|${destination}` → soonest minutes
  #primedStations = new Set();
  #advisoryIds = null; // null until the first read
  #elevators = null;
  #connected = null;

  /**
   * One refresh cycle for every station of the config, plus the network.
   *
   * `fireEvents: false` refreshes the data without touching the trigger
   * memory, for the refreshes a scene asked for: an event fired as the
   * consequence of a scene action could loop through a scene. A transition
   * seen then still fires at the next scheduled cycle.
   *
   * @returns {Promise<{ stations: number, advisories: number, events: number }>}
   */
  async refresh(gladys, config, { fireEvents = true } = {}) {
    const apiKey = apiKeyOf(config);
    const stations = config.stations;
    const [advisories, elevators, ...boards] = await Promise.allSettled([
      fetchAdvisories(apiKey),
      fetchElevators(apiKey),
      ...stations.map((abbr) => fetchDepartures(abbr, apiKey)),
    ]);

    const states = [];
    const events = [];

    // Forget the stations the user no longer follows.
    for (const abbr of this.boards.keys()) {
      if (!stations.includes(abbr)) {
        this.boards.delete(abbr);
        this.#primedStations.delete(abbr);
      }
    }

    for (const result of boards) {
      if (result.status !== 'fulfilled') {
        continue;
      }
      const board = result.value;
      this.boards.set(board.station, board);
      states.push(...stationStates(gladys, board));
      if (fireEvents) {
        events.push(...this.#approachEvents(gladys, config, board));
      }
    }

    if (advisories.status === 'fulfilled') {
      this.advisories = advisories.value;
      this.updatedAt = new Date();
      if (fireEvents) {
        events.push(...this.#advisoryEvents(advisories.value));
      }
    }
    if (elevators.status === 'fulfilled') {
      this.elevators = elevators.value;
      if (fireEvents) {
        events.push(...this.#elevatorEvents(elevators.value));
      }
    }
    if (advisories.status === 'fulfilled') {
      states.push(
        ...networkStates(gladys, {
          advisories: this.advisories,
          elevators: elevators.status === 'fulfilled' ? this.elevators : '',
        }),
      );
    }

    const failures = [advisories, elevators, ...boards].filter((r) => r.status === 'rejected');
    for (const failure of failures) {
      logger.warn(`BART read failed: ${failure.reason?.message ?? failure.reason}`);
    }

    if (states.length > 0) {
      await gladys.publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS });
    }
    for (const { key, data } of events) {
      try {
        await gladys.publishSceneEvent(key, data);
      } catch (err) {
        logger.error(`Scene event ${key} refused`, err);
      }
    }

    // Every read failed: BART is unreachable (or the key is refused).
    const allFailed = failures.length === 2 + stations.length;
    await this.#setConnected(gladys, !allFailed);
    if (allFailed) {
      throw failures[0].reason;
    }
    return {
      stations: boards.filter((result) => result.status === 'fulfilled').length,
      advisories: this.advisories.length,
      events: events.length,
    };
  }

  /**
   * Fresh departures of one station, published on its device. Fires no event
   * (used by the scene actions and the Configuration screen).
   */
  async refreshStation(gladys, config, abbr) {
    const board = await fetchDepartures(abbr, apiKeyOf(config));
    this.boards.set(abbr, board);
    await gladys.publishChangedStates(stationStates(gladys, board), {
      heartbeat: STATE_HEARTBEAT_MS,
    });
    await this.#setConnected(gladys, true);
    return board;
  }

  async #setConnected(gladys, connected) {
    if (this.#connected === connected) {
      return;
    }
    this.#connected = connected;
    try {
      await (connected
        ? gladys.setConnectionStatus(true)
        : gladys.setConnectionStatus(false, CONNECTION_LOST));
    } catch (err) {
      logger.error('Connection status refused', err);
    }
  }

  // A train to a destination gets within `alert_minutes`: one event per
  // train, when the soonest departure to that destination crosses the limit.
  #approachEvents(gladys, config, board) {
    const events = [];
    const primed = this.#primedStations.has(board.station);
    const seen = new Set();
    for (const group of groupByDestination(board.departures)) {
      const key = `${board.station}|${group.abbreviation || group.destination}`;
      seen.add(key);
      const minutes = group.minutes[0];
      const previous = this.#approach.get(key);
      this.#approach.set(key, minutes);
      const crossed =
        minutes <= config.alert_minutes &&
        (previous === undefined || previous > config.alert_minutes);
      if (!primed || !crossed) {
        continue;
      }
      const departure = board.departures.find(
        (d) => (d.abbreviation || d.destination) === (group.abbreviation || group.destination),
      );
      events.push({
        key: TRIGGERS.TRAIN_APPROACHING,
        data: {
          station: stationIds(gladys, board.station).device,
          destination: departure.abbreviation,
          direction: departure.direction,
          station_name: board.name,
          destination_name: departure.destination,
          minutes: departure.minutes,
          platform: departure.platform,
          line: departure.line,
          delay_minutes: departure.delayMinutes,
        },
      });
    }
    for (const key of this.#approach.keys()) {
      if (key.startsWith(`${board.station}|`) && !seen.has(key)) {
        this.#approach.delete(key);
      }
    }
    this.#primedStations.add(board.station);
    return events;
  }

  #advisoryEvents(advisories) {
    const previous = this.#advisoryIds;
    this.#advisoryIds = new Set(advisories.map((advisory) => advisory.id));
    if (previous === null) {
      return [];
    }
    const events = advisories
      .filter((advisory) => !previous.has(advisory.id))
      .map((advisory) => ({
        key: TRIGGERS.ADVISORY_POSTED,
        data: {
          advisory_type: advisory.type,
          location: advisory.station,
          description: advisory.description.slice(0, EVENT_TEXT_MAX_LENGTH),
        },
      }));
    if (previous.size > 0 && advisories.length === 0) {
      events.push({ key: TRIGGERS.SERVICE_NORMAL, data: { cleared_count: previous.size } });
    }
    return events;
  }

  #elevatorEvents(elevators) {
    const previous = this.#elevators;
    this.#elevators = elevators;
    if (previous === null || previous === elevators || !elevators) {
      return [];
    }
    return [
      {
        key: TRIGGERS.ELEVATOR_STATUS_CHANGED,
        data: { description: elevators.slice(0, EVENT_TEXT_MAX_LENGTH) },
      },
    ];
  }
}

// -----------------------------------------------------------------------------
// Scene triggers (fired by the monitor) and scene actions, against the SDK's
// fake Gladys and the fake BART API.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { BartMonitor, TRIGGERS } from '../src/monitor.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { stationIds } from '../src/devices/station.js';
import { normalizeConfig } from '../src/config.js';
import { defaultDepartures, mockBart } from './bart-api.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ stations: ['EMBR'], alert_minutes: 5 });

const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);
const eventsOf = (gladys, key) => gladys.fake.sceneEvents.filter((event) => event.key === key);

const antioch = (minutes) => [
  {
    destination: 'Antioch',
    abbreviation: 'ANTC',
    estimates: [{ minutes }, { minutes: minutes + 20 }],
  },
];

// The data of an event only carries keys its trigger declares: the core keeps
// the `fields` keys (filters) and the `variables` keys, drops any other.
function assertDeclaredData(event) {
  const trigger = declarationOf('scene_triggers', event.key);
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  for (const [key, value] of Object.entries(event.data)) {
    assert.ok(declared.includes(key), `${event.key}: data.${key} is not declared`);
    assert.ok(value === null || typeof value !== 'object', `data.${key} must be a primitive`);
  }
}

test('train_approaching fires once when the next train crosses the alert limit', async (t) => {
  const api = { departures: { EMBR: antioch(9) } };
  mockBart(t, api);
  const gladys = createFakeGladys();
  const monitor = new BartMonitor();

  await monitor.refresh(gladys, config);
  api.departures.EMBR = antioch(3);
  // Not primed before the first read: a restart never replays a train.
  assert.equal(eventsOf(gladys, TRIGGERS.TRAIN_APPROACHING).length, 0);

  await monitor.refresh(gladys, config);
  const events = eventsOf(gladys, TRIGGERS.TRAIN_APPROACHING);
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].data, {
    station: stationIds(gladys, 'EMBR').device,
    destination: 'ANTC',
    direction: 'north',
    station_name: 'Station EMBR',
    destination_name: 'Antioch',
    minutes: 3,
    platform: '1',
    line: 'yellow',
    delay_minutes: 0,
  });
  assertDeclaredData(events[0]);

  // The same train getting closer fires nothing more.
  api.departures.EMBR = antioch(1);
  await monitor.refresh(gladys, config);
  assert.equal(eventsOf(gladys, TRIGGERS.TRAIN_APPROACHING).length, 1);

  // It left: the next one is far, then crosses the limit in turn.
  api.departures.EMBR = antioch(18);
  await monitor.refresh(gladys, config);
  api.departures.EMBR = antioch(5);
  await monitor.refresh(gladys, config);
  assert.equal(eventsOf(gladys, TRIGGERS.TRAIN_APPROACHING).length, 2);
});

test('the train_approaching filters match the data the event carries', () => {
  const trigger = declarationOf('scene_triggers', TRIGGERS.TRAIN_APPROACHING);
  const station = trigger.fields.find((field) => field.key === 'station');
  assert.equal(station.source, 'devices', 'the station filter stores a device external_id');
  const destinations = trigger.fields.find((field) => field.key === 'destination').options;
  assert.ok(destinations.some((option) => option.value === 'ANTC'));
  const directions = trigger.fields.find((field) => field.key === 'direction').options;
  assert.deepEqual(
    directions.map((option) => option.value),
    ['north', 'south'],
  );
});

test('advisory_posted fires for each new advisory, service_normal when all are lifted', async (t) => {
  const api = { departures: { EMBR: defaultDepartures() }, advisories: [] };
  mockBart(t, api);
  const gladys = createFakeGladys();
  const monitor = new BartMonitor();
  await monitor.refresh(gladys, config);

  api.advisories = [{ id: '561', type: 'EMERGENCY', description: 'Police activity at MONT.' }];
  await monitor.refresh(gladys, config);
  await monitor.refresh(gladys, config);
  const posted = eventsOf(gladys, TRIGGERS.ADVISORY_POSTED);
  assert.equal(posted.length, 1, 'one event per advisory, not per read');
  assert.deepEqual(posted[0].data, {
    advisory_type: 'emergency',
    location: 'BART',
    description: 'Police activity at MONT.',
  });
  assertDeclaredData(posted[0]);
  const types = declarationOf('scene_triggers', TRIGGERS.ADVISORY_POSTED).fields[0].options;
  assert.ok(types.some((option) => option.value === posted[0].data.advisory_type));

  api.advisories = [];
  await monitor.refresh(gladys, config);
  const normal = eventsOf(gladys, TRIGGERS.SERVICE_NORMAL);
  assert.equal(normal.length, 1);
  assert.deepEqual(normal[0].data, { cleared_count: 1 });
  assertDeclaredData(normal[0]);
});

test('elevator_status_changed fires when BART changes the elevator status', async (t) => {
  const api = { departures: { EMBR: defaultDepartures() }, elevators: 'All in service.' };
  mockBart(t, api);
  const gladys = createFakeGladys();
  const monitor = new BartMonitor();
  await monitor.refresh(gladys, config);
  await monitor.refresh(gladys, config);
  assert.equal(eventsOf(gladys, TRIGGERS.ELEVATOR_STATUS_CHANGED).length, 0);

  api.elevators = 'The MONT elevator is out of service.';
  await monitor.refresh(gladys, config);
  const [event] = eventsOf(gladys, TRIGGERS.ELEVATOR_STATUS_CHANGED);
  assert.equal(event.data.description, 'The MONT elevator is out of service.');
  assertDeclaredData(event);
});

test('a refresh asked by a scene fires no event, the next scheduled one does', async (t) => {
  const api = { departures: { EMBR: antioch(9) } };
  mockBart(t, api);
  const gladys = createFakeGladys();
  const monitor = new BartMonitor();
  await monitor.refresh(gladys, config);

  api.departures.EMBR = antioch(3);
  api.advisories = [{ id: '7', description: 'Delay' }];
  await SCENE_ACTIONS.refresh(gladys, { fields: {}, config, monitor });
  assert.equal(gladys.fake.sceneEvents.length, 0, 'no loop through a scene');

  await monitor.refresh(gladys, config);
  assert.equal(eventsOf(gladys, TRIGGERS.TRAIN_APPROACHING).length, 1);
  assert.equal(eventsOf(gladys, TRIGGERS.ADVISORY_POSTED).length, 1);
});

test('the monitor publishes the states and reports the connection status', async (t) => {
  const api = { departures: { EMBR: defaultDepartures() } };
  mockBart(t, api);
  const gladys = createFakeGladys();
  const monitor = new BartMonitor();
  const summary = await monitor.refresh(gladys, config);
  assert.deepEqual(summary, { stations: 1, advisories: 0, events: 0 });
  assert.equal(gladys.fake.lastState(stationIds(gladys, 'EMBR').feature('next-departure')), 0);
  assert.equal(
    gladys.fake.lastState('ext:test-integration:network:bart:advisories'),
    'No delays reported.',
  );
  assert.equal(gladys.fake.connectionStatus.connected, true);

  api.down = true;
  await assert.rejects(monitor.refresh(gladys, config), /unreachable/);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.ok(gladys.fake.connectionStatus.message.fr);
});

test('get_next_train returns the next train, filtered by destination or direction', async (t) => {
  mockBart(t, { departures: { EMBR: defaultDepartures() } });
  const gladys = createFakeGladys();
  const monitor = new BartMonitor();
  const station = stationIds(gladys, 'EMBR').device;
  const run = (fields) => SCENE_ACTIONS.get_next_train(gladys, { fields, config, monitor });

  const next = await run({ station });
  assert.equal(next.found, true);
  assert.equal(next.destination_name, 'SF Airport');
  assert.equal(next.minutes, 0);

  const north = await run({ station, direction: 'north' });
  assert.equal(north.destination_name, 'Antioch');
  assert.equal(north.minutes, 12);

  const none = await run({ station, destination: 'RICH' });
  assert.equal(none.found, false);

  const declared = keysOf(declarationOf('scene_actions', 'get_next_train').outputs);
  for (const outputs of [next, none]) {
    assert.deepEqual(Object.keys(outputs).sort(), [...declared].sort());
  }
});

test('get_next_train refuses a device that is not a station', async () => {
  await assert.rejects(
    SCENE_ACTIONS.get_next_train(createFakeGladys(), {
      fields: { station: 'ext:test-integration:network:bart' },
      config,
      monitor: new BartMonitor(),
    }),
    /station/,
  );
});

test('refresh returns the declared outputs', async (t) => {
  mockBart(t, {
    departures: { EMBR: defaultDepartures() },
    advisories: [{ id: '1', description: 'Delay at DALY.' }],
  });
  const outputs = await SCENE_ACTIONS.refresh(createFakeGladys(), {
    fields: {},
    config,
    monitor: new BartMonitor(),
  });
  assert.deepEqual(outputs, { station_count: 1, advisory_count: 1, advisories: 'Delay at DALY.' });
  const declared = keysOf(declarationOf('scene_actions', 'refresh').outputs);
  assert.deepEqual(Object.keys(outputs).sort(), [...declared].sort());
});

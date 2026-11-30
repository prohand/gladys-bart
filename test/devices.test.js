import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, stationOfDevice } from '../src/devices/index.js';
import { networkStates } from '../src/devices/network.js';
import {
  departuresSummary,
  groupByDestination,
  stationIds,
  stationStates,
} from '../src/devices/station.js';
import { parseDepartures } from '../src/bart.js';
import { normalizeConfig } from '../src/config.js';
import { defaultDepartures, etdResponse } from './bart-api.js';

const gladys = createFakeGladys();
const config = normalizeConfig({ stations: ['EMBR', '12TH'] });

const boardOf = (abbr, etds = defaultDepartures()) => ({
  station: abbr,
  name: `Station ${abbr}`,
  departures: parseDepartures(etdResponse(abbr, abbr, etds).root.station[0]),
  updatedAt: new Date(),
});

test('one network device plus one device per followed station', () => {
  const devices = buildDiscoveredDevices(gladys, config);
  assert.deepEqual(
    devices.map((d) => d.external_id),
    [
      'ext:test-integration:network:bart',
      'ext:test-integration:station:EMBR',
      'ext:test-integration:station:12TH',
    ],
  );
  assert.equal(devices[1].name, 'BART Embarcadero');
});

test('Gladys accepts the discovery payload', async () => {
  // The SDK fake checks the payload like the host API does: external_id
  // prefix, known category/type/unit, the NOT NULL feature columns...
  const fresh = createFakeGladys();
  await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, config));
  assert.equal(fresh.fake.discoveredDevices.length, 3);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name ?? feature.external_id}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min must be a finite number`);
      assert.ok(Number.isFinite(feature.max), `${where}: max must be a finite number`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('the devices are refreshed by the integration, never polled by Gladys', () => {
  for (const device of buildDiscoveredDevices(gladys, config)) {
    assert.equal(device.poll_frequency, undefined);
    assert.equal(device.should_poll, false);
  }
});

test('stationOfDevice maps a station device back to its abbreviation', () => {
  assert.equal(stationOfDevice(gladys, stationIds(gladys, 'MONT').device), 'MONT');
  assert.equal(stationOfDevice(gladys, 'ext:test-integration:network:bart'), undefined);
});

test('the station states describe the next train and the board', async () => {
  const states = stationStates(gladys, boardOf('EMBR'));
  const fresh = createFakeGladys();
  await fresh.publishStates(states); // validated like the host API does
  const id = (key) => `ext:test-integration:station:EMBR:${key}`;
  assert.equal(fresh.fake.lastState(id('next-departure')), 0);
  assert.equal(fresh.fake.lastState(id('next-destination')), 'SF Airport');
  assert.equal(fresh.fake.lastState(id('next-delay')), 0);
  assert.equal(fresh.fake.lastState(id('departures')), 'SF Airport 0, 15 min · Antioch 12, 27 min');
});

test('a station without trains publishes the top of the range, not "leaving now"', () => {
  const [next, destination] = stationStates(gladys, boardOf('EMBR', []));
  assert.equal(next.state, 120);
  assert.equal(destination.text, '-');
});

test('groupByDestination flags a destination with a delayed train', () => {
  const groups = groupByDestination(boardOf('EMBR').departures);
  assert.deepEqual(
    groups.map((g) => [g.abbreviation, g.minutes, g.delayed]),
    [
      ['SFIA', [0, 15], false],
      ['ANTC', [12, 27], true],
    ],
  );
});

test('the departures summary stays short enough for a text state', () => {
  const etds = Array.from({ length: 30 }, (_, i) => ({
    destination: `Destination number ${i}`,
    abbreviation: `D${i}`,
    estimates: [{ minutes: i }],
  }));
  assert.ok(departuresSummary(boardOf('EMBR', etds).departures).length <= 250);
});

test("the network states use BART's wording when no advisory is active", () => {
  const [advisories, elevators] = networkStates(gladys, {
    advisories: [],
    elevators: 'All elevators are in service.',
  });
  assert.equal(advisories.text, 'No delays reported.');
  assert.equal(elevators.text, 'All elevators are in service.');
});

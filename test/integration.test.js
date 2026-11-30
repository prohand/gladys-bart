// -----------------------------------------------------------------------------
// The whole wiring (src/integration.js) against the SDK's fake Gladys: what
// Gladys sees from connection to configuration change.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../src/integration.js';
import { stationIds } from '../src/devices/station.js';
import { defaultDepartures, mockBart } from './bart-api.js';

async function start(t, { config = { stations: ['EMBR'] }, api } = {}) {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const fetchMock = mockBart(t, api ?? { departures: { EMBR: defaultDepartures() } });
  const gladys = createFakeGladys({ config });
  const integration = registerHandlers(gladys);
  t.after(() => integration.stop());
  await gladys.connect();
  return { gladys, integration, fetchMock };
}

test('on connection: devices published, first read done, status connected', async (t) => {
  const { gladys } = await start(t);
  assert.deepEqual(
    gladys.fake.discoveredDevices.map((d) => d.external_id),
    ['ext:test-integration:network:bart', 'ext:test-integration:station:EMBR'],
  );
  assert.equal(
    gladys.fake.lastState(stationIds(gladys, 'EMBR').feature('next-destination')),
    'SF Airport',
  );
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.ok(gladys.fake.widgetRefreshes.includes('departures'));
});

test('the timer reads BART again at the configured interval', async (t) => {
  const { fetchMock } = await start(t, { config: { stations: ['EMBR'], poll_frequency: 120 } });
  const calls = fetchMock.mock.callCount();
  t.mock.timers.tick(60_000);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(fetchMock.mock.callCount(), calls, 'not yet');
  t.mock.timers.tick(60_000);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(fetchMock.mock.callCount(), calls + 3, 'advisories, elevators, one station');
});

test('a configuration change publishes the new stations and reads them', async (t) => {
  const api = { departures: { EMBR: defaultDepartures(), MONT: defaultDepartures() } };
  const { gladys } = await start(t, { api });
  await gladys.fake.configUpdated({ stations: ['EMBR', 'MONT'] });
  assert.equal(gladys.fake.discoveredDevices.length, 3);
  assert.equal(gladys.fake.lastState(stationIds(gladys, 'MONT').feature('next-departure')), 0);
});

test('the Configuration screen test button reports the live state', async (t) => {
  const { gladys } = await start(t);
  const ack = await gladys.fake.action('test_connection', {});
  assert.equal(ack.success, true);
  assert.match(ack.data.message.en, /Connected to BART: 4 departures announced/);
  assert.match(ack.data.message.fr, /Connecté à BART/);
});

test('the scene actions and the widget are reachable through Gladys', async (t) => {
  const { gladys } = await start(t);
  const scene = await gladys.fake.sceneAction('get_next_train', {
    station: stationIds(gladys, 'EMBR').device,
  });
  assert.equal(scene.success, true);
  const widget = await gladys.fake.widgetGet('departures', { settings: {}, language: 'en' });
  assert.equal(widget.success, true);
});

test('BART unreachable at start: the status says so, nothing crashes', async (t) => {
  const { gladys } = await start(t, { api: { down: true } });
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.equal(gladys.fake.discoveredDevices.length, 2, 'the devices are still published');
});

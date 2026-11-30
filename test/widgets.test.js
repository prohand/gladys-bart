import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { BartMonitor } from '../src/monitor.js';
import { stationIds } from '../src/devices/station.js';
import { DEPARTURES_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { defaultDepartures, mockBart } from './bart-api.js';

const config = normalizeConfig({ stations: ['EMBR'] });
const departures = WIDGETS[DEPARTURES_WIDGET];

const getContent = (gladys, monitor, { settings = {}, language = 'en', cfg = config } = {}) =>
  departures.get(gladys, { settings, language, units: 'metric', config: cfg, monitor });

test('the departures content is rendered exactly as sent', async (t) => {
  mockBart(t, { departures: { EMBR: defaultDepartures() } });
  const content = await getContent(createFakeGladys(), new BartMonitor());
  // [] = nothing the core would drop, truncate or trim to the content budget.
  assert.deepEqual(validateWidgetContent(content), []);

  const tile = content.components.find((c) => c.type === 'value');
  assert.equal(tile.label, 'SF Airport');
  assert.equal(tile.value, 'Leaving');
  const status = content.components.find((c) => c.type === 'status');
  assert.deepEqual(
    status.items.map((item) => item.value),
    ['Leaving, 15 min', '12, 27 min (delayed)', 'Normal'],
  );
});

test('the computed texts follow the language of the dashboard', async (t) => {
  mockBart(t, { departures: { EMBR: defaultDepartures() } });
  const content = await getContent(createFakeGladys(), new BartMonitor(), { language: 'fr' });
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items[1].value, '12, 27 min (en retard)');
});

test('the widget shows the station of its setting and the advisories', async (t) => {
  mockBart(t, {
    departures: { EMBR: defaultDepartures(), MONT: defaultDepartures() },
    advisories: [{ id: '1', type: 'EMERGENCY', description: 'Police activity.' }],
  });
  const gladys = createFakeGladys();
  const monitor = new BartMonitor();
  await monitor.refresh(gladys, config);
  const content = await getContent(gladys, monitor, {
    settings: { station: stationIds(gladys, 'MONT').device },
  });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].text, 'Station MONT');
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items.at(-1).color, 'danger');
  assert.ok(content.components.some((c) => c.type === 'text' && c.text === 'Police activity.'));
});

test('the empty and failure contents are valid too', async (t) => {
  const fetchMock = mockBart(t, { down: true });
  const gladys = createFakeGladys();
  const noStation = await getContent(gladys, new BartMonitor(), {
    cfg: normalizeConfig({ stations: [] }),
  });
  assert.deepEqual(validateWidgetContent(noStation), []);
  const down = await getContent(gladys, new BartMonitor());
  assert.deepEqual(validateWidgetContent(down), []);
  assert.ok(
    down.components.some((c) => c.type === 'button'),
    'a refresh button stays',
  );
  assert.ok(fetchMock.mock.callCount() > 0);
});

test('a fresh board is served without another API call', async (t) => {
  const fetchMock = mockBart(t, { departures: { EMBR: defaultDepartures() } });
  const gladys = createFakeGladys();
  const monitor = new BartMonitor();
  await monitor.refresh(gladys, config);
  const calls = fetchMock.mock.callCount();
  await getContent(gladys, monitor);
  assert.equal(fetchMock.mock.callCount(), calls);
});

test('the refresh button re-reads BART and answers a short toast', async (t) => {
  const fetchMock = mockBart(t, { departures: { EMBR: defaultDepartures() } });
  const gladys = createFakeGladys();
  const monitor = new BartMonitor();
  const content = await getContent(gladys, monitor);
  const buttons = content.components.filter((c) => c.type === 'button' && c.action);
  assert.ok(buttons.length > 0);
  for (const { action } of buttons) {
    const before = fetchMock.mock.callCount();
    const message = await departures.action(gladys, {
      actionKey: action.key,
      params: action.params ?? {},
      settings: {},
      config,
      monitor,
    });
    assert.ok(fetchMock.mock.callCount() > before, 'BART was read again');
    assert.ok(message.en && message.en.length <= 200);
    assert.ok(message.fr && message.de && message.es);
  }
  assert.equal(gladys.fake.sceneEvents.length, 0, 'a tap fires no scene event');
});

test('an unknown widget action fails, so the user sees the error', async () => {
  await assert.rejects(
    departures.action(createFakeGladys(), {
      actionKey: 'unknown',
      params: {},
      settings: {},
      config,
      monitor: new BartMonitor(),
    }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});

test('an empty station setting falls back on the first followed station', async (t) => {
  mockBart(t, { departures: { EMBR: defaultDepartures() } });
  const content = await getContent(createFakeGladys(), new BartMonitor(), {
    settings: { station: '' },
  });
  assert.equal(content.components[0].text, 'Station EMBR');
});

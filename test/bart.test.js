import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BartApiError,
  fetchAdvisories,
  fetchDepartures,
  fetchElevators,
  parseAdvisories,
  parseDepartures,
} from '../src/bart.js';
import { bsaResponse, defaultDepartures, etdResponse, mockBart } from './bart-api.js';

const KEY = 'TEST-KEY';

test('parseDepartures sorts the trains, reads "Leaving" as 0 and the delay in minutes', () => {
  const { root } = etdResponse('EMBR', 'Embarcadero', defaultDepartures());
  const departures = parseDepartures(root.station[0]);
  assert.deepEqual(
    departures.map((d) => [d.abbreviation, d.minutes]),
    [
      ['SFIA', 0],
      ['ANTC', 12],
      ['SFIA', 15],
      ['ANTC', 27],
    ],
  );
  assert.equal(departures[0].direction, 'south');
  assert.equal(departures[0].line, 'yellow');
  assert.equal(departures[3].delayMinutes, 5);
});

test('parseDepartures leaves cancelled trains out and accepts lists of one', () => {
  const station = {
    etd: {
      destination: 'Richmond',
      abbreviation: 'RICH',
      estimate: [
        { minutes: '4', cancelflag: '1', delay: '0', color: 'RED', direction: 'North' },
        { minutes: '14', cancelflag: '0', delay: '0', color: 'RED', direction: 'North' },
      ],
    },
  };
  assert.deepEqual(
    parseDepartures(station).map((d) => d.minutes),
    [14],
  );
  assert.deepEqual(parseDepartures({}), [], 'no train at night');
});

test('parseAdvisories ignores BART\'s "No delays reported" entry', () => {
  assert.deepEqual(parseAdvisories(bsaResponse([]).root), []);
  const [advisory] = parseAdvisories(
    bsaResponse([{ id: '560', type: 'EMERGENCY', description: 'Major delay at MONT.' }]).root,
  );
  assert.deepEqual(advisory, {
    id: '560',
    type: 'emergency',
    station: 'BART',
    description: 'Major delay at MONT.',
  });
});

test('the client reads departures, advisories and elevators from the API', async (t) => {
  const fetchMock = mockBart(t, {
    departures: { EMBR: defaultDepartures() },
    advisories: [{ id: '1', description: 'Delay' }],
    elevators: 'One elevator out of service.',
  });
  const board = await fetchDepartures('EMBR', KEY);
  assert.equal(board.station, 'EMBR');
  assert.equal(board.departures.length, 4);
  assert.equal((await fetchAdvisories(KEY)).length, 1);
  assert.equal(await fetchElevators(KEY), 'One elevator out of service.');

  const url = new URL(fetchMock.mock.calls[0].arguments[0]);
  assert.equal(url.origin, 'https://api.bart.gov');
  assert.equal(url.searchParams.get('key'), KEY);
  assert.equal(url.searchParams.get('json'), 'y');
});

test('an API error becomes a BartApiError that never leaks the key', async (t) => {
  mockBart(t, { departures: {} });
  await assert.rejects(fetchDepartures('XXXX', KEY), (err) => {
    assert.ok(err instanceof BartApiError);
    assert.match(err.message, /Invalid orig/);
    assert.ok(!err.message.includes(KEY));
    return true;
  });
});

test('a network failure or an HTTP error is reported as such', async (t) => {
  const fetchMock = mockBart(t, { down: true });
  await assert.rejects(fetchAdvisories(KEY), /BART API unreachable/);
  fetchMock.mock.mockImplementation(async () => ({ ok: false, status: 503 }));
  await assert.rejects(fetchAdvisories(KEY), /HTTP 503/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG, PUBLIC_API_KEY, apiKeyOf } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps the known stations only, uppercased and deduplicated', () => {
  assert.deepEqual(normalizeConfig({ stations: ['embr', 'EMBR', 'XXXX', '12TH'] }).stations, [
    'EMBR',
    '12TH',
  ]);
  assert.deepEqual(normalizeConfig({ stations: 'mont, powl' }).stations, ['MONT', 'POWL']);
  assert.deepEqual(normalizeConfig({ stations: [] }).stations, []);
});

test('normalizeConfig coerces and bounds the numeric fields', () => {
  const config = normalizeConfig({ alert_minutes: '8', poll_frequency: '600' });
  assert.equal(config.alert_minutes, 8);
  assert.equal(config.poll_frequency, 600);
  assert.equal(normalizeConfig({ poll_frequency: 5 }).poll_frequency, 60, 'one minute minimum');
  assert.equal(normalizeConfig({ alert_minutes: 'abc' }).alert_minutes, 5);
});

test('the public BART key is used until the user enters one', () => {
  assert.equal(apiKeyOf(normalizeConfig()), PUBLIC_API_KEY);
  assert.equal(apiKeyOf(normalizeConfig({ api_key: '  ' })), PUBLIC_API_KEY);
  assert.equal(apiKeyOf(normalizeConfig({ api_key: ' MINE ' })), 'MINE');
});

// -----------------------------------------------------------------------------
// Device type: BART NETWORK
//
// One device for the whole BART system: the service advisories and the
// elevator status, which BART publishes for the network, not per station.
// There is a single BART network: its platform id is the fixed `bart`.
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';

export const NETWORK_DEVICE_TYPE = 'network';
const NETWORK_PLATFORM_ID = 'bart';

// Feature keys: part of the external ids, never rename one.
export const NETWORK_FEATURES = {
  ADVISORIES: 'advisories',
  ELEVATORS: 'elevators',
};

const TEXT_MAX_LENGTH = 250;

export function networkIds(gladys) {
  return gladys.externalIds(NETWORK_DEVICE_TYPE, NETWORK_PLATFORM_ID);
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

/** Discovery payload of the network device. */
export function buildNetworkDevice(gladys) {
  const ids = networkIds(gladys);
  return {
    name: 'BART network',
    external_id: ids.device,
    should_poll: false,
    features: [
      textFeature('Service advisories', ids.feature(NETWORK_FEATURES.ADVISORIES)),
      textFeature('Elevators', ids.feature(NETWORK_FEATURES.ELEVATORS)),
    ],
  };
}

export function truncate(text, max = TEXT_MAX_LENGTH) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** States of the network device. */
export function networkStates(gladys, { advisories, elevators }) {
  const ids = networkIds(gladys);
  const states = [
    {
      device_feature_external_id: ids.feature(NETWORK_FEATURES.ADVISORIES),
      // BART's own wording when the network runs normally.
      text: truncate(
        advisories.length > 0
          ? advisories.map((advisory) => advisory.description).join(' / ')
          : 'No delays reported.',
      ),
    },
  ];
  if (elevators) {
    states.push({
      device_feature_external_id: ids.feature(NETWORK_FEATURES.ELEVATORS),
      text: truncate(elevators),
    });
  }
  return states;
}

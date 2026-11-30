// -----------------------------------------------------------------------------
// Manifest actions: the buttons of the Configuration screen (manifest
// `actions`). The resolved message is displayed under the button; a thrown
// error is displayed instead.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { fetchAdvisories } from './bart.js';
import { apiKeyOf } from './config.js';
import { TEXTS, translate } from './i18n.js';

const logger = createLogger({ name: 'actions' });

export const ACTIONS = {
  // Check the API key and the network with a real read: the advisories, and
  // the departures of the first followed station.
  async test_connection(gladys, { config, monitor }) {
    logger.info('Action test_connection -> live request to BART');
    const advisories = await fetchAdvisories(apiKeyOf(config));
    const [abbr] = config.stations;
    if (!abbr) {
      return {
        en: 'Connected to BART. Choose at least one station to follow.',
        fr: 'Connecté à BART. Choisissez au moins une gare à suivre.',
        de: 'Mit BART verbunden. Wählen Sie mindestens einen Bahnhof.',
        es: 'Conectado a BART. Elija al menos una estación.',
      };
    }
    const board = await monitor.refreshStation(gladys, config, abbr);
    const count = board.departures.length;
    const service = translate((language) =>
      advisories.length === 0
        ? TEXTS.normal[language]
        : TEXTS.advisories(advisories.length)[language],
    );
    return {
      en: `Connected to BART: ${count} departures announced at ${board.name}. Service: ${service.en}.`,
      fr: `Connecté à BART : ${count} départs annoncés à ${board.name}. Service : ${service.fr}.`,
      de: `Mit BART verbunden: ${count} Abfahrten angekündigt in ${board.name}. Betrieb: ${service.de}.`,
      es: `Conectado a BART: ${count} salidas anunciadas en ${board.name}. Servicio: ${service.es}.`,
    };
  },
};

// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`, SDK v0.14+, Gladys 5.1+).
//
// `departures`: the departure board of one station — the next train, the
// next departures per destination, the network service state and a refresh
// button. The content is computed from the monitor's last read (src/monitor.js)
// and re-pulled after every refresh cycle (see refreshWidgets).
//
// Each entry of WIDGETS is keyed by the widget `key` and exposes:
//   - get(gladys, { settings, language, config, monitor }): the content;
//   - action(gladys, { actionKey, params, config, monitor }): a tapped button.
// Check the contents with `validateWidgetContent` (see test/widgets.test.js).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { stationOfDevice } from './devices/index.js';
import { DELAYED_FROM_MINUTES, groupByDestination } from './devices/station.js';
import { TEXTS, pick } from './i18n.js';
import { stationName } from './stations.js';

const logger = createLogger({ name: 'widgets' });

// Widget key, as declared in the manifest `widgets` field.
export const DEPARTURES_WIDGET = 'departures';

// Keys of the `button` actions the content declares.
const DEPARTURES_ACTIONS = { REFRESH: 'refresh' };

// Destinations listed (the status block holds 10 rows, one is the service).
const MAX_DESTINATIONS = 8;

const cut = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

const minutesText = (minutes, language) =>
  minutes === 0 ? pick(TEXTS.leaving, language) : `${minutes}`;

// The station the widget shows: its setting, or the first followed station.
function widgetStation(gladys, settings, config) {
  return (settings?.station && stationOfDevice(gladys, settings.station)) || config.stations[0];
}

// The monitor's board when fresh enough, a new read otherwise.
async function boardOf(gladys, { abbr, config, monitor }) {
  const board = monitor.boards.get(abbr);
  const maxAgeMs = config.poll_frequency * 2 * 1000;
  if (board && Date.now() - board.updatedAt.getTime() < maxAgeMs) {
    return board;
  }
  return monitor.refreshStation(gladys, config, abbr);
}

function serviceItem(monitor, language) {
  const count = monitor.advisories.length;
  if (count === 0) {
    return {
      label: TEXTS.service,
      icon: 'check-circle',
      value: pick(TEXTS.normal, language),
      color: WIDGET_COLORS.SUCCESS,
    };
  }
  const emergency = monitor.advisories.some((advisory) => advisory.type === 'emergency');
  return {
    label: TEXTS.service,
    icon: 'alert-triangle',
    value: pick(TEXTS.advisories(count), language),
    color: emergency ? WIDGET_COLORS.DANGER : WIDGET_COLORS.WARNING,
  };
}

const refreshButton = {
  type: 'button',
  label: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
  icon: 'refresh-cw',
  style: 'secondary',
  action: { key: DEPARTURES_ACTIONS.REFRESH },
};

export const WIDGETS = {
  [DEPARTURES_WIDGET]: {
    async get(gladys, { settings, language, config, monitor }) {
      logger.debug(`onWidgetGet <- ${DEPARTURES_WIDGET}`);
      const ttl_seconds = Math.min(3600, Math.max(10, config.poll_frequency));
      const abbr = widgetStation(gladys, settings, config);
      if (!abbr) {
        return {
          ttl_seconds,
          components: [
            {
              type: 'text',
              variant: 'body',
              text: {
                en: 'Choose a station in the integration configuration.',
                fr: "Choisissez une gare dans la configuration de l'intégration.",
                de: 'Wählen Sie einen Bahnhof in der Konfiguration der Integration.',
                es: 'Elija una estación en la configuración de la integración.',
              },
            },
          ],
        };
      }

      let board;
      try {
        board = await boardOf(gladys, { abbr, config, monitor });
      } catch (err) {
        logger.warn(`Widget read failed: ${err.message}`);
        return {
          ttl_seconds: 60,
          components: [
            { type: 'text', variant: 'heading', text: cut(stationName(abbr), 40) },
            {
              type: 'text',
              variant: 'body',
              text: {
                en: 'BART real-time data is unavailable right now.',
                fr: 'Les données temps réel de BART sont indisponibles pour le moment.',
                de: 'Die BART-Echtzeitdaten sind derzeit nicht verfügbar.',
                es: 'Los datos en tiempo real de BART no están disponibles ahora.',
              },
            },
            refreshButton,
          ],
        };
      }

      const [next] = board.departures;
      const groups = groupByDestination(board.departures).slice(0, MAX_DESTINATIONS);
      const components = [
        { type: 'text', variant: 'heading', text: cut(board.name, 40) },
        next
          ? {
              type: 'value',
              label: cut(next.destination, 24),
              icon: 'clock',
              value: minutesText(next.minutes, language),
              unit: next.minutes === 0 ? undefined : 'min',
              color:
                next.delayMinutes >= DELAYED_FROM_MINUTES
                  ? WIDGET_COLORS.WARNING
                  : WIDGET_COLORS.PRIMARY,
            }
          : {
              type: 'value',
              label: {
                en: 'Next train',
                fr: 'Prochain train',
                de: 'Nächster Zug',
                es: 'Próximo tren',
              },
              icon: 'moon',
              value: cut(pick(TEXTS.noTrain, language), 12),
              color: WIDGET_COLORS.NEUTRAL,
            },
        {
          type: 'status',
          items: [
            ...groups.map((group) => ({
              label: cut(group.destination, 40),
              icon: group.direction === 'south' ? 'arrow-down' : 'arrow-up',
              value: cut(
                `${group.minutes.map((m) => minutesText(m, language)).join(', ')} min${
                  group.delayed ? ` (${pick(TEXTS.delayed, language)})` : ''
                }`,
                40,
              ),
              color: group.delayed ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
            })),
            serviceItem(monitor, language),
          ],
        },
      ];
      if (monitor.advisories.length > 0) {
        components.push({
          type: 'text',
          variant: 'body',
          text: cut(monitor.advisories.map((advisory) => advisory.description).join('\n'), 300),
        });
      }
      components.push(refreshButton);
      // Drop the undefined `unit` of a "Leaving" tile.
      return {
        ttl_seconds,
        components: components.map((component) =>
          Object.fromEntries(Object.entries(component).filter(([, v]) => v !== undefined)),
        ),
      };
    },

    // `params` are declared in the content, never user input. After a
    // successful action the core re-pulls the content: no nudge needed.
    async action(gladys, { actionKey, config, monitor }) {
      logger.info(`onWidgetAction <- ${DEPARTURES_WIDGET}.${actionKey}`);
      if (actionKey === DEPARTURES_ACTIONS.REFRESH) {
        // A tap is a user command, not something that happened on BART: no
        // scene event comes out of it.
        await monitor.refresh(gladys, config, { fireEvents: false });
        return {
          en: 'Departures updated',
          fr: 'Départs mis à jour',
          de: 'Abfahrten aktualisiert',
          es: 'Salidas actualizadas',
        };
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/**
 * Freshness nudge: ask the core to re-pull every widget now (after a refresh
 * cycle, a config change or a reconnection). Rate-limited core-side, dropped
 * silently while disconnected.
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}

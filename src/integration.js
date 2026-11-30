// -----------------------------------------------------------------------------
// SDK wiring of the BART integration: every handler, registered on the
// `gladys` client passed in (a real one in index.js, the SDK's fake Gladys in
// the tests), plus the refresh timer.
//
// The BART API is read by the integration's own timer, at the interval of the
// config (`poll_frequency`): one cycle reads the advisories and every followed
// station together, so the devices, the widget and the scene triggers always
// see the same snapshot. The devices therefore carry no `poll_frequency`.
// -----------------------------------------------------------------------------

import { logger } from '@gladysassistant/integration-sdk';
import { ACTIONS } from './actions.js';
import { normalizeConfig } from './config.js';
import { buildDiscoveredDevices } from './devices/index.js';
import { BartMonitor } from './monitor.js';
import { SCENE_ACTIONS } from './scenes.js';
import { WIDGETS, refreshWidgets } from './widgets.js';

/**
 * Register every handler on `gladys`, before `connect()`.
 * @returns the controller: `{ monitor, config(), refresh(), stop() }`
 */
export function registerHandlers(gladys) {
  const monitor = new BartMonitor();
  let config = normalizeConfig();
  let timer = null;
  let running = null;

  // One scheduled cycle; never two at once (a slow API must not pile them up).
  async function refresh() {
    if (running) {
      return running;
    }
    running = monitor
      .refresh(gladys, config)
      .then((summary) => {
        refreshWidgets(gladys);
        return summary;
      })
      .catch((err) => {
        logger.error(`BART refresh failed: ${err.message}`);
        return null;
      })
      .finally(() => {
        running = null;
      });
    return running;
  }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function start() {
    stop();
    timer = setInterval(refresh, config.poll_frequency * 1000);
    return refresh();
  }

  const publishDevices = () =>
    gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));

  // --- Discovery: Gladys asks for the list of devices ------------------------
  gladys.onScanRequest(async () => {
    logger.info('onScanRequest -> publishing the BART devices');
    await publishDevices();
  });

  // --- A device was added: give it its values right away ---------------------
  // Gladys drops the states of a feature that does not exist yet; the SDK
  // forgets them on creation, so the next cycle re-sends them.
  gladys.onDeviceCreated(async () => {
    await refresh();
  });

  // --- Configuration screen buttons ------------------------------------------
  for (const [key, handler] of Object.entries(ACTIONS)) {
    gladys.onAction(key, (fields) => handler(gladys, { fields, config, monitor }));
  }

  // --- Scene actions ---------------------------------------------------------
  // The scene TRIGGERS need no handler: the monitor fires them.
  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(key, (fields) =>
      handler(gladys, { fields, config, monitor, onRefreshed: () => refreshWidgets(gladys) }),
    );
  }

  // --- Dashboard widgets -----------------------------------------------------
  for (const [key, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(key, (request) => widget.get(gladys, { ...request, config, monitor }));
    gladys.onWidgetAction(key, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config, monitor }),
    );
  }

  // --- Configuration updated by the user -------------------------------------
  gladys.onConfigUpdated(async (newConfig) => {
    logger.info('onConfigUpdated -> new configuration received');
    config = normalizeConfig(newConfig);
    // New stations are new devices: publish them, then read with the new
    // interval and key.
    await publishDevices();
    await start();
  });

  // --- Connection lifecycle --------------------------------------------------
  gladys.on('connected', async () => {
    try {
      config = normalizeConfig(await gladys.getConfig());
      await publishDevices();
      // The first cycle also reports the connection status to BART.
      await start();
    } catch (err) {
      logger.error('Post-connection initialization failed', err);
      await gladys
        .setConnectionStatus(false, {
          en: 'Initialization failed, check the integration logs.',
          fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
          de: 'Initialisierung fehlgeschlagen, prüfen Sie die Protokolle der Integration.',
          es: 'La inicialización falló, revise los registros de la integración.',
        })
        .catch(() => {});
    }
  });

  gladys.on('disconnected', stop);

  return { monitor, config: () => config, refresh, stop };
}

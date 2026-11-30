# BART

Real-time departures and service advisories of BART, the San Francisco Bay Area metro, in Gladys Assistant: one device per station, scene triggers (train approaching, advisories, elevators), scene actions and a departures dashboard widget.

_Départs en temps réel et alertes du métro BART de la baie de San Francisco dans Gladys Assistant._

Data: the public [BART API](https://www.bart.gov/schedules/developers/api) (cloud).

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: in development. Follow the progress in the [issues](https://github.com/prohand/gladys-bart/issues).

## Install

From Gladys: **Integrations** → external integrations store → **BART** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/prohand/gladys-bart · Open in a codespace: https://codespaces.new/prohand/gladys-bart

The Docker image is published by the **Release** workflow as `ghcr.io/prohand/gladys-bart:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)

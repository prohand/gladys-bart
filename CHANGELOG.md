# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-11-30

### Added

- First version of the BART integration, created from the Gladys JavaScript template.
- Real-time departures of the followed BART stations (one device per station: next departure, next destination, delay, departures by destination), read from the public BART API.
- BART network device: active service advisories and elevator status.
- Configuration: stations to follow, approach alert, refresh interval, optional personal BART API key (the public key is used by default), and a "Test the BART connection" button.
- Scene triggers: BART train approaching, BART service advisory, BART service back to normal, BART elevator status changed.
- Scene actions: get the next BART train (by destination or direction), refresh BART data.
- Dashboard widget "BART departures": next trains per destination, service state and a refresh button.
- Manifest and documentation in English, French, German and Spanish.

### Changed

- `@gladysassistant/integration-sdk` checked at its latest version (0.16.1).
- The integration uses the BART cloud API only (`transports: ["cloud"]`) and is listed for the United States (`countries: ["US"]`, Gladys 5.3.0 or later).

### Removed

- The example devices, weather driver and demo scene and widget entries of the template.

[Unreleased]: https://github.com/prohand/gladys-bart/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/prohand/gladys-bart/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-bart/releases/tag/v1.1.0

// -----------------------------------------------------------------------------
// A fake BART API for the tests: `mockBart(t, api)` replaces `fetch` and
// answers from the mutable `api` object, in the exact JSON shape of
// api.bart.gov (lists of one as plain objects included). Tests never touch
// the network.
// -----------------------------------------------------------------------------

const envelope = (root) => ({
  '?xml': { '@version': '1.0', '@encoding': 'utf-8' },
  root: { '@id': '1', date: '11/30/2026', time: '08:44:18 AM PST', ...root },
});

const estimate = ({
  minutes,
  platform = '1',
  direction = 'North',
  color = 'YELLOW',
  delay = 0,
}) => ({
  minutes: String(minutes),
  platform,
  direction,
  length: '9',
  color,
  hexcolor: '#ffff33',
  bikeflag: '1',
  delay: String(delay),
  cancelflag: '0',
  dynamicflag: '0',
});

/** ETD answer. `etds`: `[{ destination, abbreviation, estimates: [{ minutes, ... }] }]`. */
export function etdResponse(abbr, name, etds) {
  return envelope({
    station: [
      {
        name,
        abbr,
        etd: etds.map((etd) => ({
          destination: etd.destination,
          abbreviation: etd.abbreviation,
          limited: '0',
          estimate: etd.estimates.map((e) => ({ ...estimate(e), ...(e.raw ?? {}) })),
        })),
      },
    ],
    message: '',
  });
}

/** Advisories answer; an empty list is BART's "No delays reported." entry. */
export function bsaResponse(advisories) {
  const bsa =
    advisories.length === 0
      ? { station: '', description: { '#cdata-section': 'No delays reported.' } }
      : advisories.map((a) => ({
          '@id': a.id,
          station: a.station ?? 'BART',
          type: a.type ?? 'DELAY',
          description: { '#cdata-section': a.description },
          posted: 'Mon Nov 30 2026 06:21 AM PST',
          expires: 'No time provided.',
        }));
  return envelope({ bsa, message: '' });
}

export function elevatorResponse(text) {
  return envelope({ bsa: [{ station: 'ALL', description: { '#cdata-section': text } }] });
}

export const errorResponse = (text, details) => ({
  root: { message: { error: { text, details } } },
});

/** The departures a station announces by default. */
export function defaultDepartures() {
  return [
    {
      destination: 'Antioch',
      abbreviation: 'ANTC',
      estimates: [{ minutes: 12 }, { minutes: 27, delay: 300 }],
    },
    {
      destination: 'SF Airport',
      abbreviation: 'SFIA',
      estimates: [
        { minutes: 'Leaving', direction: 'South', platform: '2' },
        { minutes: 15, direction: 'South', platform: '2' },
      ],
    },
  ];
}

/**
 * Replace `fetch` with the fake API. `api` is read on every request:
 *   - departures: { [abbr]: etds } (missing station → "Invalid orig" error)
 *   - advisories: [{ id, type, description, station }]
 *   - elevators: string
 *   - down: true to make every request fail like a network error
 * Resolves the mock, whose `calls` hold the requested URLs.
 */
export function mockBart(t, api) {
  return t.mock.method(globalThis, 'fetch', async (input) => {
    if (api.down) {
      throw new TypeError('fetch failed');
    }
    const url = new URL(input);
    const reply = (body) => ({ ok: true, status: 200, json: async () => body });
    if (url.pathname.endsWith('/etd.aspx')) {
      const abbr = url.searchParams.get('orig');
      const etds = api.departures?.[abbr];
      return reply(
        etds
          ? etdResponse(abbr, `Station ${abbr}`, etds)
          : errorResponse('Invalid orig', `The orig station parameter ${abbr} is invalid.`),
      );
    }
    if (url.pathname.endsWith('/bsa.aspx') && url.searchParams.get('cmd') === 'elev') {
      return reply(elevatorResponse(api.elevators ?? 'All elevators are in service.'));
    }
    if (url.pathname.endsWith('/bsa.aspx')) {
      return reply(bsaResponse(api.advisories ?? []));
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });
}

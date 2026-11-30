// -----------------------------------------------------------------------------
// Texts the code builds at runtime (widget content, action messages), in the
// four languages of the manifest. A multi-language object is picked by Gladys;
// `pick` serves the texts the integration has to format itself.
// -----------------------------------------------------------------------------

export const LANGUAGES = ['en', 'fr', 'de', 'es'];

/** The text of `message` in `language`, English when it has none. */
export function pick(message, language) {
  return message[language] ?? message.en;
}

/** Build a multi-language object from a function of the language. */
export function translate(build) {
  return Object.fromEntries(LANGUAGES.map((language) => [language, build(language)]));
}

export const TEXTS = {
  leaving: { en: 'Leaving', fr: 'Départ', de: 'Fährt ab', es: 'Saliendo' },
  noTrain: { en: 'No train', fr: 'Aucun train', de: 'Kein Zug', es: 'Sin tren' },
  delayed: { en: 'delayed', fr: 'en retard', de: 'verspätet', es: 'con retraso' },
  service: { en: 'Service', fr: 'Service', de: 'Betrieb', es: 'Servicio' },
  normal: { en: 'Normal', fr: 'Normal', de: 'Normal', es: 'Normal' },
  advisories: (count) => ({
    en: `${count} advisor${count > 1 ? 'ies' : 'y'}`,
    fr: `${count} avis`,
    de: `${count} Meldung${count > 1 ? 'en' : ''}`,
    es: `${count} aviso${count > 1 ? 's' : ''}`,
  }),
};

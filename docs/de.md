# BART

Echtzeit-Abfahrten und Störungsmeldungen der BART (Bay Area Rapid Transit), der S-Bahn der San Francisco Bay Area, in Gladys Assistant.

Die Integration liest die öffentliche BART-API (Cloud, Internetzugang erforderlich). Kein Konto nötig: Standardmäßig wird der öffentliche BART-API-Schlüssel verwendet.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **BART** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** der Integration:

- **Zu verfolgende Bahnhöfe**: die BART-Bahnhöfe, deren Abfahrten Sie sehen möchten (standardmäßig Embarcadero). Jeder wird ein Gladys-Gerät.
- **Annäherungsalarm (Min.)**: Der Szenenauslöser „BART-Zug nähert sich" löst aus, wenn ein Zug so viele Minuten entfernt ist (standardmäßig 5).
- **Aktualisierungsintervall (s)**: wie oft die BART-API gelesen wird, mindestens eine Minute (standardmäßig 60 s).
- **BART-API-Schlüssel (optional)**: leer lassen, um den öffentlichen Schlüssel zu verwenden. Geben Sie Ihren eigenen Schlüssel von der [BART-Entwicklerseite](https://www.bart.gov/schedules/developers/api) ein, falls der öffentliche Schlüssel begrenzt ist.

Speichern Sie und klicken Sie auf **BART-Verbindung testen**: Die Meldung zeigt die Anzahl der angekündigten Abfahrten an Ihrem ersten Bahnhof und den Betriebszustand.

## Geräte

Öffnen Sie den Reiter **Entdecken** und fügen Sie die Geräte hinzu:

- **BART network**: die aktiven Störungsmeldungen und der Aufzugsstatus.
- **BART &lt;Bahnhof&gt;** (eins pro verfolgtem Bahnhof): nächste Abfahrt (Minuten, 0 = Zug fährt ab), nächstes Ziel, Verspätung des nächsten Zuges (Minuten) und die Übersicht der Abfahrten nach Ziel (z. B. `SF Airport 0, 15 min · Antioch 12, 27 min`).

## Szenen und Dashboards

Szenenauslöser:

- **BART-Zug nähert sich**: Ein Zug fährt bald von einem verfolgten Bahnhof ab (innerhalb des Annäherungsalarms). Filter: Bahnhof, Ziel, Richtung. Variablen: Bahnhof, Ziel, Minuten bis zur Abfahrt, Bahnsteig, Linienfarbe, Verspätung.
- **BART-Störungsmeldung**: BART hat eine neue Meldung veröffentlicht. Filter: Art (Verspätung, Notfall, Sonstiges). Variablen: Text der Meldung, betroffener Bereich.
- **BART-Betrieb wieder normal**: Alle Meldungen wurden aufgehoben.
- **BART-Aufzugsstatus geändert**: BART hat den Aufzugsstatus aktualisiert (Variable: der Statustext).

Die Auslöser reagieren nur auf Änderungen: Ein Neustart der Integration spielt die aktuelle Lage nicht erneut ab.

Szenenaktionen:

- **Nächsten BART-Zug abrufen**: liest die nächste Abfahrt eines Bahnhofs, optional zu einem Ziel oder in eine Richtung. Ausgaben: Zug gefunden, Bahnhof, Ziel, Minuten bis zur Abfahrt, Bahnsteig, Linienfarbe, Verspätung. Beispiel: vor dem Verlassen des Hauses „Nächster Zug nach Antioch in 7 Minuten" ansagen.
- **BART-Daten aktualisieren**: liest Abfahrten und Meldungen sofort. Ausgaben: gelesene Bahnhöfe, aktive Meldungen, Texte der Meldungen.

Dashboard-Widget **BART-Abfahrten**: der nächste Zug, die nächsten Abfahrten pro Ziel (verspätete in Orange), der Betriebszustand, die Texte der Meldungen und eine Schaltfläche **Aktualisieren**. Wählen Sie den Bahnhof in den Widget-Einstellungen (standardmäßig der erste verfolgte Bahnhof).

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-bart/issues).

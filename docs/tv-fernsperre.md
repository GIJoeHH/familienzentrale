# v35: Fernseher aus der Ferne sperren

Neuer Bereich „Fernseher“ (nur Daniel und Swantje): „Jetzt sperren“ und „Freigeben“ für den Philips, von überall aus, ohne VPN.

## Einspielen
1. `supabase/migrations/2026-12-25_tv_fernsperre.sql` im SQL Editor ausführen (setzt Phase 1, 4 und 8 voraus, mehrfach ausführbar, ändert keine Daten).
2. Pull Request mergen.
3. Die PIN-Sperre auf dem Fernseher um die Abfrage erweitern, dann in der App „Fernseher verbinden“ › „Code anzeigen“ und den Code am Fernseher eingeben.

Ohne Schritt 1 zeigt der Bereich nur einen Hinweis, der Rest der App läuft normal.

## Ablauf
- Die App schreibt `tv/philips` {befehl: `sperren` oder `freigeben`, von, zeit}. Lesen und schreiben dürfen den Bereich `tv` nur Eltern, geregelt in der Datenbank.
- Der Fernseher fragt selbst ab. Er hat keinen Familien-Login, nur einen eigenen Schlüssel. Damit bekommt er den Sperrstatus und sonst nichts. In der Datenbank steht der Schlüssel nur als Hash.
- Kopplung über einen zehnstelligen Code (10 Minuten, einmal gültig). Neu verbinden macht den alten Schlüssel ungültig.

## Schnittstelle für den Fernseher
`POST {url}/rest/v1/rpc/<name>` mit den Kopfzeilen `apikey: <anonKey>` und `Content-Type: application/json` (Werte aus `config.js`).

| Aufruf | Inhalt | Antwort |
|---|---|---|
| `tv_koppeln` | `{"p_code":"0123456789"}` | Schlüssel als Text, `null` = Code falsch oder abgelaufen |
| `tv_abfrage` | `{"p_schluessel":"…","p_sperre_aktiv":true}` | `{"gesperrt":true,"frei":false,"stand":1798000000000}`, `null` = Schlüssel ungültig |

- `p_sperre_aktiv`: zeigt der Fernseher gerade die PIN-Abfrage?
- `stand`: Nummer des letzten Befehls. Die PIN am Fernseher hebt die Sperre mit dieser Nummer auf; ein neues „Jetzt sperren“ hat eine neue Nummer und sperrt wieder.
- `frei`: „Freigeben“ in den letzten 15 Minuten. Nimmt die PIN-Abfrage weg bis zum nächsten Ausschalten, auch außerhalb der freien Zeiten.
- Keine Verbindung: letzter bekannter Stand gilt weiter. Die Sperre nach Uhrzeit läuft immer.

## Grenzen
- Ist der Fernseher aus oder offline, greift ein Befehl erst, wenn er wieder online ist.
- Wer das WLAN am Fernseher vor dem Sperren trennt, umgeht die Fernsperre, nicht aber die Sperre nach Uhrzeit.

## Tests
- `tests/db/run.sh` (`pruefungen10.sql`), `node tests/app/test-tv.mjs`

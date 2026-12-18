# Phase 4, Teil A – Kalender und Familienlogistik (v22, 18.12.2026)

## Umgesetzt
- **Ansichten:** Liste (wie bisher, ab heute), Tag und Woche mit Vor/Zurück und „Heute“; Monatskalender wählt den Tag. Wochenansicht am iPhone untereinander, ab 900 px sieben Spalten.
- **Suche** über Titel, Ort, Notiz, Fach, Art, Treffpunkt und Personen, auch in vergangenen Terminen. Reine Belegt-Zeiten werden nicht durchsucht (sie enthalten keine Details).
- **Überschneidungen:** gleiche Person, gleicher Tag, überlappende Zeiten (ohne Ende: 60 Minuten). Rot an der Karte, Hinweis beim Speichern und unter „Deine Aufmerksamkeit ist gefragt“ (nächste 7 Tage).
- **Gemeinsam frei** in Tag- und Wochenansicht (gleiche Berechnung wie im Wochenbericht).
- **Logistik am Termin:** Wer bringt, wer holt ab, Treffpunkt, Treffzeit, Anfahrt in Minuten → „Abfahrt hh:mm“ (Treffzeit bzw. Beginn minus Anfahrt).
- **Teilnahme:** je eingeladener Person zusagen/absagen/offen (Feld `zu_<person>`, damit sich gleichzeitige Zusagen nicht in die Quere kommen).
- **Checkliste am Termin** (z. B. Trikot, Trinkflasche), abhakbar in der Karte.
- **Erinnerung** 30 Minuten bis 1 Tag vorher: erscheint in der App unter „Aufmerksamkeit“ (auch bei geöffneter App, Prüfung jede Minute).
- **Herkunft** sichtbar: „importiert“, „aus Erfassen“, „vorgeschlagen“.
- **Import ohne Überschreiben:** Ein erneuter .ics-Import aktualisiert nur Titel, Datum, Zeit und Ort. Fahrdienst, Notiz, Checkliste und Zusagen bleiben, die Beschreibung aus der Datei steht in `ics_notiz`. Keine Dubletten (feste ID aus UID).

## Migration
Keine. Neue Felder an `termine`: `holt`, `treffpunkt`, `treffzeit`, `anfahrt`, `erinnerung`, `check`, `zu_<person>`, `ics_notiz`.

## Tests
`node tests/app/test.mjs`: 138 Prüfungen bestanden (16 neu: Überschneidung in Karte und Cockpit, Suche inkl. Vergangenheit, Tag/Woche, freie Zeit, Logistikfelder und Abfahrtszeit, Checkliste, Zusage/Absage, Erinnerung zur richtigen Zeit, Re-Import behält eigene Ergänzungen). `tests/db/run.sh` unverändert bestanden.

## Offen
- Teil B: Schulzentrale (Stundenplan, Noten, Ansprechpartner), echter Lernplan und Lernkarten-Erweiterungen.
- Automatische Aktualisierung von Abo-Kalendern läuft bereits alle 15 Minuten (Belegt/Details); importierte .ics-Dateien bleiben manuell.

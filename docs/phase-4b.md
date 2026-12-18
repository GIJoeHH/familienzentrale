# Phase 4 Teil B (v23): Schulzentrale und Lernen

## Neu
- **Reiter „Schule“** (Seitenleiste, iPhone unter „Mehr“). Eltern sehen Finn und Kjell, Kinder nur sich selbst.
  - Klassenstufe je Kind (`schule/info_<kind>`), wird an die Lernkarten-KI übergeben.
  - Stundenplan Mo–Fr, Fach je Stunde antippen und eintragen.
  - Hausaufgaben: Aufgaben mit Typ `hausaufgabe`.
  - Klassenarbeiten, Tests, Referate: Termine mit Art „Klassenarbeit“. Je Termin „Lernplan“ und „Note“.
  - **Lernplan**: legt Lernschritte an den Tagen vor der Arbeit an (feste IDs `auto_lernen_<termin>_<n>`, wandern mit, wenn sich das Datum ändert). Die Cockpit-Regel „Klassenarbeit in ≤14 Tagen“ nutzt dieselbe Funktion.
  - **Noten** (neue Sammlung `noten`: person, fach, note, art, gewicht, datum, thema, termin) mit gewichtetem Schnitt je Fach.
  - Ansprechpartner (Lehrkräfte, Sekretariat) mit Telefon- und Mail-Link.
  - Schuldokumente aus der Dokumentenablage (Kategorie Schule).
- **Lernen**
  - Wiederholung nach Lernkasten: Fälligkeit je Karte (1, 2, 4, 7, 14 Tage), letzte falsche Antwort wird gemerkt.
  - Fortschritt je Fach als Balken, Lernsets archivieren.
  - Abfrage wählbar: fällige, alle, nur falsche, Prüfungsmodus; Karte umdrehen, Antwort tippen oder Multiple Choice; Richtung vorwärts, rückwärts, gemischt.
  - Getippte Antworten werden tolerant geprüft (Groß/klein, Satzzeichen, ein Tippfehler). „Ich hatte recht“ korrigiert eine falsche Wertung.
  - Prüfungsmodus wertet erst am Ende, danach „Falsche üben“.
  - KI: neue Art „Übungsaufgaben“, Klassenstufe fließt ein. Kinder weiterhin nur Lernkarten, kein freier Chat.

## Einspielen
1. `supabase/migrations/2026-12-18_phase4_noten.sql` im SQL Editor ausführen (mehrfach ausführbar). Noten lesen und schreiben nur Eltern und die eigene Person.
2. Edge Function `ki` mit der neuen `index.ts` neu deployen (Name exakt `ki`). Alte App-Versionen funktionieren weiter.
3. PR mergen.

## Tests
- `tests/db/run.sh`: neue Prüfungen `pruefungen4.sql` (Sichtbarkeit und Schreibrechte für Noten).
- `node tests/app/test.mjs`: Szenario 9 Schule und Lernen (Stundenplan, Lernplan, Noten, Kontakte, Lernkasten, Tippen, Multiple Choice, Prüfung), Kinder-Sicht.

## Offen
- Stundenplan-Import aus Fotos (z. B. über den Erfassen-Knopf) folgt mit Phase 7 (KI-Assistent).
- Zeugnisse als Dokumente laufen über die Dokumentenablage, keine eigene Auswertung.

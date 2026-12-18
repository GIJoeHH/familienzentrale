# Phase 2 – Erfassen, Aufgaben, Ablage (v19, 18.12.2026)

## Umgesetzt
- **Gemeinsame Aufgabenverwaltung** (Bereich „Aufgaben“, früher „Haushalt“, Sammlung `aufgaben`): Haushalt, Besorgungen, Organisation, Schule, Fahrzeuge, Reisen, Sonstiges in einer Liste.
  - Wiederholung einmalig / täglich / wöchentlich / monatlich / jährlich / alle n Tage, „irgendwann in der Woche“, Reihum zwischen frei gewählten Personen, Priorität, Pause bis, Checkliste mit Fortschritt je Termin, Notiz, Frist-Kennzeichen.
  - Ansichten: nach Fälligkeit (Überfällig, Heute, Diese Woche, Nächste 30 Tage, Später, Erledigt der letzten 7 Tage) und Woche je Person. Filter Person (kombinierbar) und Kategorie.
  - Erledigt gilt je Vorkommen und speichert wer und wann (Verlauf „zuletzt erledigt“).
  - Ändern „nur dieses Mal“ oder „dieses und alle zukünftigen Male“ (Serie wird geteilt, Vergangenheit bleibt).
  - Urlaubsmodus: pausiert Haushaltsaufgaben, „Leere Tage füllen“ im Essensplan lässt die Tage frei.
  - Alte Ämter und Fristen werden von der Migration übernommen (gleiche IDs, Erledigt-Stände bleiben). Bis die Migration läuft, zeigt die App sie trotzdem als Aufgaben und überführt sie bei der ersten Änderung.
- **Aktionsmenü „⋯“** an Aufgaben, Terminen und Dokumenten: Bearbeiten, Übertragen (einmal/dauerhaft), Überspringen, Pausieren, Löschen mit Rückfrage. Löschen bleibt 90 Tage über „Zuletzt gelöscht“ wiederherstellbar.
- **Termine bearbeiten** (bisher nur löschen).
- **Zentrale Erfassung** („+“ unten rechts am iPhone/iPad, „+ Erfassen“ in der Seitenleiste am Mac): Foto, PDF, Text oder Diktat. Die KI erkennt den Dokumenttyp und schlägt Termine, Aufgaben, Fristen, Einkauf, Rechnung, Lernkarten und Ablage vor. Alles erscheint als bearbeitbare Vorschau; gespeichert wird erst mit „Übernehmen“. Inhalt wird als unzuverlässige Eingabe behandelt, Felder werden geprüft (Datum, Uhrzeit, Personen), unbekannte Aktionen verworfen. Rechnungen laufen weiter über die bestehende Rechnungsfunktion.
  - Kinder: keine freie KI-Analyse. Schnellaktionen „Als Aufgabe speichern“, „Termin eintragen“, „Lernkarten daraus machen“.
- **Dokumentablage** (Bereich „Ablage“, Sammlung `dokumente`, privater Speicher `dokumente`): Jedes Original liegt nur einmal dort; Termine und Aufgaben verweisen per `dok: [id]` darauf, das Dokument kennt seine Verweise (`refs`). Freigabe je Dokument: ganze Familie, nur Eltern, nur ich. Öffnen über kurzlebige signierte Links (5 Minuten).
- **Konfliktprüfung:** Änderungen gehen über `doc_update_v` mit Versionsnummer. Hat jemand anderes inzwischen andere Felder geändert, wird zusammengeführt. Wurde dasselbe Feld geändert, wird nichts überschrieben, die aktuelle Fassung erscheint mit Hinweis.

## Migration
`supabase/migrations/2026-12-18_phase2_aufgaben_dokumente.sql` (mehrfach ausführbar, setzt Phase 1 voraus):
- Ämter (`haushalt`) und Fristen (`fristen`) → `aufgaben`, Erledigt-Schlüssel von Kalenderwoche auf Datum umgestellt
- Funktion `doc_update_v(coll, id, patch, version)`
- Speicher `dokumente` mit Regeln: Eltern alles, Kinder eigener Ordner und `familie/`
Die Sicherungskopie aus Phase 1 (`docs_sicherung_20261218`) enthält die alten Ämter und Fristen.

## Betroffene Dateien
`index.html`, `store.js`, `sw.js`, `supabase/migrations/2026-12-18_phase2_aufgaben_dokumente.sql`, `tests/db/*`, `tests/app/*`, `README.md`

## Tests
- `tests/db/run.sh`: beide Migrationen je zweimal, 58 Prüfungen (davon 15 neu: Umwandlung, Erledigt-Schlüssel, Versionskonflikt, Speicherregeln) – bestanden.
- `node tests/app/test.mjs`: 99 Prüfungen (41 neu: Aufgabenliste, Teilaufgaben, Erledigt je Vorkommen, Übertragen, Reihum, Serie teilen, Urlaub, Konflikt zusammenführen / ablehnen, Löschen mit Rückfrage, Termin bearbeiten, Erfassen mit Vorschau und Korrektur, Dokumentverweise, Kinder ohne KI, kein Querscrollen in „Ablage“) – bestanden.

## Offen / bekannte Grenzen
- Die Erfassung nutzt die KI-Funktion `ki` (Aufgabe `prompt`, nur Eltern). Für Kinder bleibt es bei Schnellaktionen.
- Ablage: Bilder werden als JPEG, mehrere Bilder als ein PDF gespeichert. Keine Volltextsuche im Dokument, nur in Name, Kategorie und Zusammenfassung → Phase 6
- Konfliktprüfung gilt für Änderungen (update); komplettes Überschreiben (set) bleibt wie bisher.
- Cockpit, Regeln und Wochenbericht → Phase 3

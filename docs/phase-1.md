# Phase 1 – Stabilisieren (v17, 18.12.2026)

## Umgesetzt
- **Datumslogik:** „heute“ ist immer der Kalendertag in Europe/Berlin (`berlinYmd`, `dateOf`, `wdIdx`, `plusTage`). Die App prüft den Tageswechsel beim Wiederöffnen, bei Fokus und alle 30 s und zeichnet dann alles neu. Behebt den Vortag im Kopf nach dem Öffnen aus dem Standby. ICS-Import rechnet UTC-Zeiten nach Berliner Zeit um.
- **Live-Status:** „live“ nur bei bestätigtem Echtzeit-Kanal und stehender Verbindung; sonst „verbinde …“ oder „offline“ mit Hinweisleiste. Hängende Verbindungen werden nach 20 s neu aufgebaut.
- **Login vs. Ansicht:** Die Auswahl oben heißt „Ansicht“ und filtert nur. Urheber (Einkauf, Wünsche, Erledigt, Favorit) ist die angemeldete Person; der Server setzt `erstellt_von` zusätzlich selbst.
- **Berechtigungen auf Datenebene** (Migration `supabase/migrations/2026-12-18_phase1_berechtigungen.sql`):
  - Sicherungskopie `docs_sicherung_20261218` beim ersten Lauf
  - Spalten `erstellt_von`, `geaendert_von`, `version`, `erstellt_at` per Trigger (nicht fälschbar)
  - Freigabestufen je Datensatz über `data._sicht`: `privat`, `partner`, `eltern`, `personen` (+ `_personen`), `familie` (Standard)
  - Geschenkgeheimnis: Sammlung `geschenke`, für die beschenkte Person unsichtbar (auch im Verlauf); Altdaten aus `geburtstage` übernommen
  - Wünsche ändern/löschen nur Eltern oder Urheber
  - Änderungsverlauf `docs_verlauf` (90 Tage) mit gleichen Leserechten, `doc_wiederherstellen()`, `verlauf_entfernen()` (nur Eltern)
- **Übersicht ohne Doppelungen:** Heute nur in „Mein Tag“ (Erledigtes eingeklappt), „Als Nächstes“ = 7 Tage ab morgen, „Rest der Woche“ mit überfälligen Ämtern, „Fristen & Geburtstage“ getrennt.
- **iPhone:** Tabellen (Krankenakte, Fixkosten) werden unter 641 px zu Karten, Touch-Flächen ≥ 40 px, Fehler erscheinen als Hinweis statt verschluckt zu werden.
- **Zuletzt gelöscht:** unter „Mehr“, mit Wiederherstellen.

## Betroffene Dateien
`index.html`, `store.js`, `sw.js`, `supabase/migrations/2026-12-18_phase1_berechtigungen.sql`, `tests/`, `README.md`

## Tests
- `tests/db/run.sh`: Schema + Migration (zweimal) gegen lokales PostgreSQL 16 mit Supabase-Nachbau, 43 Prüfungen der Zugriffsregeln – bestanden.
- `node tests/app/test.mjs`: Oberfläche mit Beispieldaten im iPhone-13-, iPad- und Desktop-Format, 58 Prüfungen (Datum, Tageswechsel, andere Zeitzone, Live/Offline, Urheber, Geschenke für Kinder, Doppelungen, kein Querscrollen) – bestanden.

## Offen / bekannte Grenzen
- Konfliktprüfung beim gleichzeitigen Speichern (Spalte `version` liegt bereit) → Phase 2
- Aktionsmenü für Bearbeiten/Löschen, einheitliche Komponenten → Phase 2
- Freigabestufen haben noch keine Auswahl in der Oberfläche → ab Phase 2 je Modul
- Fixkosten-IDs enthalten den Empfängernamen (sichtbar in Lösch-Ereignissen) → Phase 5
- Wiederhergestellte Einträge bekommen die wiederherstellende Person als Urheber
- Gelöschte Rechnungs-Originale lassen sich nicht wiederherstellen (Datei wird aus Datenschutzgründen sofort gelöscht)

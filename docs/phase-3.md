# Phase 3 – Familiencockpit, Regeln, Wochenbericht (v21, 18.12.2026)

## Umgesetzt
- **„Deine Aufmerksamkeit ist gefragt“** oben auf der Übersicht. Zeigt nur Vorgänge, bei denen etwas zu tun ist, nach Dringlichkeit sortiert (rot = überfällig oder heute/morgen, orange = bald, grau = Hinweis). Ein Tipp öffnet den Originaleintrag und hebt ihn kurz hervor. ✕ blendet einen Hinweis für 3 Tage aus.
- **Regeln** (eine zentrale Funktion `hinweise()`, jede Regel mit festem Schlüssel):
  | Regel | Auslöser | Aktion |
  | --- | --- | --- |
  | Aufgabe überfällig | offenes Vorkommen in der Vergangenheit | Erledigt |
  | Frist | Frist in ≤ 7 Tagen | Erledigt |
  | Rechnung (nur Eltern) | fällig in ≤ 3 Tagen oder überfällig | öffnet Rechnung |
  | Fahrdienst fehlt | Handball eines Kindes in ≤ 7 Tagen ohne „Wer fährt“ | „Ich fahre“ (nur Eltern) |
  | Klassenarbeit | in ≤ 14 Tagen | „Lernplan anlegen“ → Aufgabe mit Checkliste bis zum Vortag |
  | Geburtstag | in ≤ 14 Tagen, Geschenk nicht bestellt/gekauft | „Geschenk-Aufgabe“, für den Beschenkten unsichtbar |
  | Essen | heute/morgen nicht geplant (nur Eltern, nicht im Urlaub) | öffnet Wochenplan |
  | Urlaub | beginnt in ≤ 7 Tagen | „Packliste anlegen“ |
  | Wochenbericht | Samstag/Sonntag (abschaltbar) | öffnet Wochenbericht |
- **Keine Doppelungen:** Aktionen legen Aufgaben mit festen IDs an (`auto_lernen_<termin>`, `auto_geschenk_<geburtstag>_<jahr>`, `auto_packliste_<datum>`). Was unter „Aufmerksamkeit“ steht, erscheint nicht zusätzlich in „Rest der Woche“ oder „Fristen & Geburtstage“.
- **Verknüpfungen bleiben aktuell:** Wird die Quelle verschoben (Klassenarbeit, Geburtstag, Urlaub), wandert die verknüpfte Aufgabe mit. Von Hand verschobene oder erledigte Aufgaben bleiben unverändert.
- **Die nächsten 7 Tage:** kompakte Wochenvorschau (Personenpunkte, Anzahl Termine, Geburtstag, Klassenarbeit, Essen). Tipp öffnet den Tag im Kalender.
- **Übersicht anpassen:** Karten ein- und ausblenden, Wochenbericht-Hinweis an/aus. Gespeichert je Person als privates Dokument (`einstellungen/cockpit_<person>`, `_sicht: privat`), also auch für Partner nicht lesbar.
- **Wochenbericht** (unter „Mehr“): ab Samstag automatisch für die kommende Woche, sonst die laufende. Zahlen auf einen Blick, fehlende Fahrdienste, Klassenarbeiten, Rechnungen (nur Eltern), Fristen und Aufgaben, Geburtstage, mögliche gemeinsame Familienzeit (≥ 2 Stunden frei, werktags 17–21 Uhr, Wochenende 10–21 Uhr, Belegt-Zeiten und 30 Minuten Fahrt eingerechnet), Tag für Tag mit Essen. „Drucken / als PDF“ über den Druckdialog.
- **Krankenakte (v20):** Diagnosen von Hand eintragen (eigene PR-Beschreibung).

## Benachrichtigungen auf dem iPhone
Web-Push gibt es auf dem iPhone ab iOS 16.4 nur für Web-Apps, die zum Home-Bildschirm hinzugefügt sind. Es braucht außerdem einen Server, der zeitgesteuert sendet (Schlüsselpaar, gespeicherte Push-Abos, eine geplante Supabase-Funktion). Hintergrundprozesse in der Web-App selbst gibt es auf iOS nicht. Deshalb gibt es in dieser Phase eine In-App-Lösung: Hinweise erscheinen beim Öffnen unter „Aufmerksamkeit“, der Wochenbericht-Hinweis ist pro Person abschaltbar. Echtes Push kann später ergänzt werden, wenn gewünscht.

## Migration
Keine. Neue Daten liegen in vorhandenen Sammlungen (`aufgaben`, `einstellungen`) und nutzen die Freigabestufen aus Phase 1.

## Betroffene Dateien
`index.html`, `sw.js`, `tests/app/test.mjs`, `docs/phase-3.md`, `README.md`

## Tests
- `node tests/app/test.mjs`: 122 Prüfungen bestanden (19 neu für Phase 3 und 4 für die Krankenakte): alle Regeln, „Ich fahre“, Lernplan ohne Doppelung, Geschenk-Aufgabe unsichtbar für Finn, Aufgabe zieht beim Verschieben des Termins mit, Ausblenden privat gespeichert, Karten anpassen, Sprung zum Original, Wochenbericht inkl. Sonntag → nächste Woche, Finn ohne Rechnungs- und Geschenkhinweise, kein Querscrollen.
- `tests/db/run.sh`: unverändert bestanden (keine Datenbankänderung).

## Offen
- Lernplan ist eine Aufgabe mit Checkliste; ein echter Lernplan mit Tagen und Lernkarten folgt in Phase 4.
- Regeln für Erstattungen, Verträge und neue Fixkosten folgen mit den Phasen 5 und 6.
- Echtes Push (siehe oben) ist optional.

# Phase 6 (v25): Dokumente und Verträge

Der Bereich „Ablage“ heißt jetzt „Dokumente“ und ist zur Dokumenten- und Vertragsverwaltung ausgebaut. Bestehende Dokumente bleiben unverändert und erscheinen wie bisher.

## Neu
- **Dokumentarten**: Personalausweis, Reisepass, Geburtsurkunde, Versicherung, Mitgliedschaft, Abonnement, Kaufvertrag, Garantie, Schulunterlage, Fahrzeugunterlage, sonstiger Vertrag, allgemeines Dokument. Die Kategorie ergibt sich aus der Art.
- **Felder je Art**: Name, Person, Anbieter, Nummer, Vertragsbeginn bzw. Kaufdatum, Laufzeit, Verlängerung, Kündigungsfrist, Ablaufdatum (gültig bis, Garantie bis, festes Vertragsende), Kosten mit Rhythmus, Notiz, Datei (optional), Freigabe.
- **Fristen**: Laufzeitende und „kündigen bis“ werden berechnet. Ist eine Frist verpasst, rollt der Vertrag auf die nächste Verlängerung.
- **Ausweisnummern** werden in der Liste nur gekürzt gezeigt (••••1234). Die KI liest keine Ausweisnummern aus.
- **Freigabe** je Dokument: nur ich, Daniel und Swantje, Eltern, ausgewählte Personen, ganze Familie. Kinder: nur ich, ich und die Eltern, ganze Familie. Ausweise und Verträge starten bei Eltern mit „Eltern“.
- **Neu anlegen und bearbeiten** direkt im Bereich (auch ohne Datei, z. B. nur Vertragsdaten). Bearbeiten über das Aktionsmenü ⋯. Eine neue Datei ersetzt die alte.
- **Fristen und Abläufe** oben in der Liste, Filter nach Kategorie, Person und „Nur mit Frist“.
- **Cockpit**: Hinweis bei ablaufenden Ausweisen (120 Tage vorher), Garantien (45 Tage) und sonstigen Abläufen (60 Tage) sowie bei Kündigungsfristen (45 Tage). „Aufgabe anlegen“ erzeugt genau eine Aufgabe (feste ID `auto_dok_<id>_<art>`) mit der Freigabe des Dokuments. Danach verschwindet der Hinweis.
- **Verknüpfungen** (nur Eltern): Fixkosten-Posten und Rechnungen am Vertrag. Fixkosten und Rechnungen zeigen „Vertrag: …“ bzw. „Gehört zu: …“ mit Sprung zum Dokument. Kosten kommen bei Verknüpfung aus den Fixkosten (keine doppelte Pflege).
- **Zentrales Erfassen**: Vorschlag „Dokument ablegen“ enthält jetzt Art, Anbieter und Ablaufdatum.

## Sicherheit (Migration)
`supabase/migrations/2026-12-18_phase6_dokumente.sql`: Bisher konnten Eltern jede Datei im Speicher `dokumente` öffnen, auch private Dateien des Partners. Jetzt darf eine Datei nur öffnen, wer das zugehörige Dokument lesen darf (gleiche Regel wie in der Datenbank), oder wer sie selbst hochgeladen hat. Löschen dürfen nur, wer hochgeladen hat, oder Eltern, die das Dokument sehen dürfen. Hochladen bleibt wie bisher. Mehrfach ausführbar, ändert keine Daten.

## Tests
- `tests/db/run.sh`: neue Prüfungen `pruefungen6.sql` (private Datei des Partners gesperrt, „ausgewählte Personen“, Kinder sehen keine Eltern-Dateien, Löschschutz, ohne Anmeldung nichts). Alle bestanden.
- `node tests/app/test.mjs`, Szenario 11: Fristen, Cockpit-Hinweis und Aufgabe, gekürzte Ausweisnummer, Vertrag mit Fixkosten und Rechnung, Neuanlage mit Datei im Eltern-Ordner, Bearbeiten, Filter, Kinder-Sicht. Alle bestanden.

## Offen
- Hochsensible Dateien liegen verschlüsselt bei Supabase (Speicher-Standard), aber nicht zusätzlich Ende-zu-Ende-verschlüsselt. Das wäre ein eigener Schritt mit Schlüsselverwaltung auf den Geräten.

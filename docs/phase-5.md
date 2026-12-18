# Phase 5 (v24): Rechnungen, Erstattungen, Krankenakte, Fixkosten

Kein SQL nötig. Alle neuen Angaben liegen in den bestehenden Sammlungen `rechnungen`, `gesundheit` und `fixkosten`, die die Datenbank seit Phase 1 nur Eltern zeigt. Bestehende Erfassung, Originale, QR-Codes, Zahlungshistorie, Körpergrafik und Sammel-PDF bleiben unverändert.

## Rechnungen
- **Zahlungsstatus** getrennt vom Erstattungsstatus: Offen, Lastschrift erwartet, Teilweise bezahlt, Bezahlt, Storniert.
- **Teilzahlungen und mehrere Zahlungen** je Rechnung (`zahlungen[]` mit Datum, Betrag, Konto). „Bezahlt“ bucht den Rest. Das alte Feld `bezahlt` bleibt führend.
- **Zahlart** Überweisung oder Lastschrift. Lastschriften erzeugen keine Zahlungserinnerung und keinen QR-Code.
- **QR-Code erst nach Prüfung**: Er erscheint erst, wenn jemand „Daten geprüft“ antippt oder die Rechnung bearbeitet und speichert. Bei Teilzahlung enthält er den Restbetrag. Die App überweist nie selbst.
- **Mahnungen** werden beim Einlesen der ursprünglichen Rechnung zugeordnet (`mahnungZu`), mit Hinweis, falls die schon bezahlt ist.
- **Kategorien und Filter** nach Jahr, Kategorie, Person und Status.
- **Jahresübersicht** nach Kategorie und Person, Arztrechnungen mit Erstattung und Eigenanteil, **CSV-Export** für die Steuer (Arbeitsliste zur Prüfung).
- **Kontoauszug abgleichen**: Die KI liest ausgehende Zahlungen, die App ordnet sie offenen Rechnungen zu (Betrag, Name, Rechnungsnummer). Jede Zuordnung bestätigst du einzeln. Unsichere sind nicht vorausgewählt. Der Auszug wird nicht gespeichert.

## Erstattungen
- Je Stelle (PKV, bei Beihilfe-Berechtigten zusätzlich Beihilfe) Status und erstatteter Betrag (`erst.pkv`, `erst.bh`). Alte Markierungen „eingereicht“ werden übernommen.
- Offene Erstattungen und Eigenanteil werden nur aus erfassten Beträgen berechnet.
- **Erstattungsbescheid einlesen** (Krankenakte oder zentrales Erfassen): Die KI liest die Positionen, die App schlägt passende Rechnungen vor. Sichere Treffer sind vorausgewählt, unsichere und nicht gefundene markiert. Der Bescheid wird einmal gespeichert und mit den Rechnungen verknüpft.
- Cockpit: Hinweis, wenn Erstattungen seit über 4 Wochen ausstehen.

## Krankenakte
- **Gesundheitsakte je Person**, chronologisch und filterbar: Arztbesuche (auch aus Rechnungen), Behandlungen, Arztbriefe/Befunde, Laborwerte, Medikamente, Allergien, Unverträglichkeiten, Impfungen, Vorsorge, Kontrolltermine, Symptome, Notizen, behandelnde Ärzte.
- **Diagnosen** mit Status (ärztlich dokumentiert, aus Rechnung übernommen, noch zu prüfen, selbst berichtet), Verlauf (aktuell, abgeschlossen) und Quellenliste. Gleiche Diagnosen aus mehreren Rechnungen bleiben eine Diagnose, mit allen Quellen.
- **Medikamentenplan** mit dokumentierter Dosierung, Einnahmezeit, verordnender Praxis und optionaler Erinnerung im Eltern-Cockpit.
- **Symptomtagebuch** mit Zeitpunkt, Stärke und möglichen Auslösern (als unbestätigt gekennzeichnet).
- Allergien mit Angabe „ärztlich bestätigt“ oder „selbst beobachtet“. Die App sichert nie Allergenfreiheit zu.
- Impfungen, Vorsorge und Kontrolltermine erinnern im Cockpit 14 Tage vorher.
- **Notfallpass** (Blutgruppe, Notfallkontakt, Versicherung, Hinweise) und PDF-Export mit frei wählbaren Abschnitten.
- Keine neue KI-Zusammenfassung. Die vorhandenen Diagnose-Erläuterungen bleiben allgemein und stellen keine Diagnosen.

## Fixkosten
- **Historie** je Posten aus eingelesenen Auszügen (`hist[]`).
- **Neue regelmäßige Abbuchungen** landen als „neu“ unter „Bitte prüfen“ und zählen erst nach „Übernehmen“ mit.
- **Preis- und Beitragsänderungen** werden nur vorgeschlagen, mit Verlauf nach der Übernahme (`aenderungen[]`).
- **Von Hand korrigieren** (✎). Korrigierte Namen und Kategorien überschreibt der nächste Import nicht.
- **Nächster erwarteter Zahlungstermin**, **Rücklage** für nicht monatliche Zahlungen, **Vorschau 30/60/90 Tage** (Fixkosten plus offene Rechnungen, als Prognose gekennzeichnet), **Monats- und Jahresvergleich** (tatsächlich gebucht gegenüber hochgerechnet), **CSV-Export**.
- Verknüpfung mit Verträgen folgt in Phase 6.

## Tests
- `node tests/app/test.mjs`, Szenario 10: Teilzahlung, Restzahlung, QR-Freigabe, Filter, Jahresübersicht, CSV, Erstattungsstatus, Bescheid-Zuordnung, Kontoauszug-Abgleich (ohne Speichern), Fixkosten-Prüfung, Vorschau, Korrektur, Import mit Änderungsvorschlag, Gesundheitsakte, Diagnose-Status, Notfallpass, Cockpit-Erinnerung, Kinder-Sicht. Alle Oberflächentests bestanden.
- Datenbanktests unverändert grün (keine Migration).

## Offen
- Allergiebewusste Essensplanung nutzt die bestätigten Allergien erst in einer späteren Phase.
- Das PDF des Notfallpasses wird im Test nicht erzeugt (PDF-Bibliothek ist im Test nicht geladen), nur die gespeicherten Angaben.

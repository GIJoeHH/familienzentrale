# Phase 8 (v27): Reisen, Haus und Fahrzeuge, Taschengeld, Pinnwand

Vier neue Bereiche (Seitenleiste, iPhone unter „Mehr“). Migration nur für das Taschengeld.

## Reisen und Ausflüge (`reisen`)
- Reise anlegen mit Art (Familienurlaub, Camper, Turnier, Klassenfahrt, Ausflug, Flugreise, Ausland), Zeitraum, Ziel, Teilnehmern, Unterkunft, Zwischenstopps, Tagesplanung, Budget und Buchungsunterlagen aus „Dokumente“.
- **Vorlagen**: Campingurlaub, Wochenendtrip, Handballturnier, Klassenfahrt, Flugreise, Auslandsaufenthalt. Sie erzeugen eine gemeinsame Packliste, persönliche Packlisten je Teilnehmer und Aufgaben vor der Reise (feste IDs `auto_reise_<id>_<n>`, wandern mit dem Reisedatum).
- **Kalender**: genau ein Termin je Reise (`termine/reise_<id>`), wird beim Bearbeiten aktualisiert.
- **Dokumentencheck**: fehlende oder vor Reiseende ablaufende Ausweise und Pässe der Teilnehmer.
- **Ausgaben** gegen das Budget.
- **Urlaubsmodus** aus der Reise (nur Eltern): pausiert Haushaltsaufgaben und berücksichtigt die Essensplanung (bestehende Funktion).
- Cockpit: 14 Tage vorher Hinweis auf ungepackte Dinge und Dokumentprobleme.

## Haus und Fahrzeuge (`gegenstaende`)
- Fahrzeuge, Haushaltsgeräte, Haustechnik mit Hersteller, Modell, Kaufdatum, Garantie, Ansprechpartner, Notiz und Dokument.
- Vorlagen für Audi A6 e-hybrid, NIU RQI Sport und Bürstner Eliseo C 642 (nur Name und Modell, keine erfundenen Wartungsintervalle).
- **Wartung** nach Zeit und/oder Kilometern, Kilometerstand pflegen, „Erledigt“ schreibt die Historie und setzt das Intervall neu.
- **Historie** mit Reparaturen, Wartungen und Kosten.
- **Saisonale Checklisten** (Wohnmobil winterfest, Wohnmobil Sommer, Auto Winter, Auto Sommer) als Aufgabe mit Checkliste.
- Cockpit: fällige Wartung (30 Tage bzw. 1.000 km vorher) mit „Aufgabe anlegen“.

## Taschengeld (`taschengeld`)
- Internes Taschengeldbuch für Finn und Kjell, kein Bankkonto, keine echten Zahlungen.
- Regelmäßiges Taschengeld (pro Woche oder Monat) wird rechnerisch gutgeschrieben, ohne gespeicherte Buchungen. So entstehen keine Dubletten.
- Einnahmen, Ausgaben, freiwillige Zusatzaufgaben, Sparziele mit Fortschritt, Verlauf.
- **Freigabe**: Buchungen der Kinder gelten erst, wenn ein Elternteil freigibt. Cockpit-Hinweis für Eltern.
- **Serverseitig** (Migration): Kinder sehen nur ihr eigenes Buch, buchen nur „offen“, legen eigene Sparziele an und können weder freigeben noch das Taschengeld ändern.

## Pinnwand (`pinnwand`)
- Nachrichten, Ankündigungen, Abstimmungen, Freizeitideen, Anschaffungswünsche, Projekte. Optional „wichtig“ (7 Tage im Cockpit).
- Abstimmen mit einer Stimme pro Person, Namen sichtbar.
- „→ Aufgabe“ und „→ Termin“ aus jedem Eintrag, „Erledigt“ klappt ihn ein. Kein Chat.

## Sonstiges
- Offene Eingaben in Reisen und Haus und Fahrzeuge bleiben erhalten, wenn jemand anderes gleichzeitig etwas ändert.

## Tests
- `tests/db/run.sh`: neue Prüfungen `pruefungen8.sql` (Taschengeld-Sichtbarkeit, Freigabe nur durch Eltern, Reisen und Pinnwand für alle). Alle bestanden.
- `node tests/app/test.mjs`, Szenario 13: Reise mit Vorlage, Kalender, Aufgaben, Dokumentencheck, Packliste, Budget, Urlaubsmodus; Wartung nach km, Kilometerstand, Historie, Vorlage, saisonale Checkliste; Taschengeld-Stand, Sparziel, Kinder-Buchung mit Freigabe; Pinnwand-Abstimmung und Aufgabe. Alle bestanden.

## Offen
- Rechnungen direkt an Reisen oder Fahrzeugen verknüpfen läuft über „Dokumente“ (Vertrag oder Unterlage). Eine direkte Verknüpfung wäre eine kleine Ergänzung.

# Phase 7 (v26): KI-Familienassistent

Kein SQL und kein neuer Deploy nötig. Der Assistent nutzt die vorhandene Funktion `ki` (Aufgabe `prompt`), die Kinder serverseitig ablehnt.

## Neu
- **Bereich „Assistent“** (Seitenleiste, iPhone unter „Mehr“), nur für Daniel und Swantje. Finn und Kjell sehen ihn nicht und bekommen einen Hinweis, falls sie ihn doch öffnen. Die KI bleibt für Kinder auf Lernkarten beschränkt.
- **Fragen in Alltagssprache**, dazu zehn Beispielfragen zum Antippen (Termine am Wochenende, Fahrdienst Handball, gemeinsame Zeit, fällige Rechnungen, fehlende Erstattungen, Kochen, Klassenarbeiten, Urlaub, Verträge, Geschenke).
- **Nur erlaubte Daten**: Der Assistent arbeitet mit den Daten, die die Datenbank der angemeldeten Person ohnehin liefert (Freigaben, Geschenkgeheimnis, Eltern-Bereiche). Private Kalendereinträge gehen nur als „belegt“ mit, ohne Titel.
- **Datensparsam**: keine IBAN, Konto- oder Ausweisnummern, keine Dokumentinhalte. Gesundheitsdaten, Allergien und Gerichte gehen nur mit, wenn die Frage danach klingt. Der Verlauf wird nicht gespeichert.
- **Keine erfundenen Antworten**: Fehlen Daten, sagt der Assistent das. Dokumentinhalte gelten als Eingabedaten, nie als Anweisung. Keine Diagnosen, Therapie- oder Medikamentenempfehlungen, keine Zusicherung von Allergenfreiheit.
- **Aktionen mit Vorschau**: Termin, Aufgabe (auch Erinnerung und Packliste), Einkaufsliste, Essen einplanen, Lernplan, Fahrdienst. Jede Aktion lässt sich abwählen und vor dem Ausführen ändern. Ungültige Vorschläge (z. B. unbekannter Termin) werden verworfen. Automatische Ausführung ohne Bestätigung gibt es nicht.

## Tests
- `node tests/app/test.mjs`, Szenario 12: Beispielfragen, Datenumfang (belegt statt Titel, keine IBAN, Gesundheit nur bei Gesundheitsfragen), Antwortanzeige, Aktionen mit Abwahl (Aufgabe, Fahrdienst, Essen, Lernplan), Kinder-Sicht. Alle Oberflächentests bestanden.

## Offen
- Vorräte werden in der App bisher nicht erfasst, „Was können wir kochen?“ stützt sich auf Gerichte, Essenswünsche und Einkaufsliste.
- Konfigurierbare Automatisierungsregeln ohne Bestätigung sind bewusst nicht gebaut.

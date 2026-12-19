# v30: Stundenplan aus Untis

**Ziel:** Den Stundenplan der Kinder nicht mehr abtippen, sondern direkt aus Untis holen, inklusive Ausfall und Vertretung.

## So funktioniert es
- Viele Schulen zeigen ihre Klassenpläne in WebUntis ohne Login (Gastzugang, „freie Version“). Die neue Edge Function `untis` liest genau diese öffentlichen Daten. Es gibt keine Zugangsdaten und kein Secret.
- Abrufen dürfen nur angemeldete Familienmitglieder. Die Function fragt ausschließlich Server unter `*.webuntis.com` ab und den offiziellen Untis-Schulfinder.
- Schule, Klasse und Kurswahl liegen in Supabase (`schule/info_<kind>`, Feld `untis`), nicht im Repo.

## In der App (Mehr › Schule › Kind wählen › „Untis“)
1. **Schule suchen** (Name und Ort) und „Wählen“.
2. **Klasse** eintragen, z. B. `8.1`. Läuft ein Kurs über eine andere Klasse (z. B. WP-Kurs über 8.5), diese unter „Kurse auch aus“ eintragen.
3. **Aus Untis laden.** Danach lädt die App den Plan bei jedem Öffnen der Schulzentrale neu.
4. **Kurse wählen:** Kurse, die parallel zu anderen laufen (2. Fremdsprache, WP, Musik-Gruppen) oder klassenübergreifend sind, sind zuerst aus. Antippen schaltet sie an. Pflichtfächer stehen unter „Pflichtfächer“ und lassen sich bei Bedarf abwählen.
5. Die Liste zeigt die sichtbaren Tage mit **Entfall**, **Vertretung**, **Zusatz** und Hinweisen der Schule.
6. **In den Stundenplan übernehmen** füllt den festen Stundenplan für die Wochentage, die Untis gerade zeigt. Andere Wochentage bleiben unverändert.

## Grenzen
- Der Gastzugang zeigt nur wenige Tage um heute. In den Ferien kommt nichts, und Montag/Dienstag fehlen, wenn die Woche schon halb vorbei ist. Dann später noch einmal übernehmen.
- Lehrkräfte zeigt der Gastzugang nicht.

## Einspielen
1. Edge Function `untis` deployen (Name exakt `untis`, Inhalt `supabase/functions/untis/index.ts`). Im Dashboard: Edge Functions › Deploy a new function › Via Editor. SQL ist nicht nötig.
2. PR mergen. Ohne die Function zeigt die App „Die Funktion „untis“ ist noch nicht in Supabase eingespielt.“, sonst ändert sich nichts.

## Tests
- `node tests/app/test.mjs`: Szenario 9b (Schulsuche, Klasse mit Zusatzklasse, Kurswahl, Entfall/Vertretung, Übernahme in den Stundenplan, Fehlermeldung).
- Die Auswertung der Untis-Antwort wurde mit echten öffentlichen Daten einer Hamburger Schule geprüft.

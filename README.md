# Familienzentrale

Familien-App der Familie Häusler für iPad, iPhone und Mac: Kalender, Essen und Einkaufsliste, Lernkarten, Geburtstage, Haushalt; für die Eltern zusätzlich Rechnungen, Krankenakte und Fixkosten.

**In diesem Repo liegt nur Code, keine Familiendaten.** Alle Daten liegen in Supabase (Server in Frankfurt), geschützt durch Login und Zugriffsregeln.

## Aufbau
- `index.html`: die App (läuft über GitHub Pages)
- `store.js`: Login, Live-Abgleich, Ablage, KI-Aufruf über Supabase
- `config.js`: Adresse und öffentlicher Schlüssel des Supabase-Projekts
- `supabase/schema.sql`: Datenbank und Zugriffsregeln
- `supabase/functions/ki/`: Server-Funktion für die KI (Anthropic-Schlüssel liegt nur dort)
- `supabase/functions/untis/`: liest Stundenpläne aus dem freien WebUntis-Zugang der Schule

## Wer sieht was
| Bereich | Daniel, Swantje | Finn, Kjell |
|---|---|---|
| Kalender, Essen, Einkauf, Haushalt, Fristen, Geburtstage | sehen und bearbeiten | sehen und bearbeiten |
| Lernkarten | alle | nur die eigenen |
| Geschenkideen | ja, außer für sich selbst | ja, außer für sich selbst |
| Einträge mit Freigabe „privat“ | nur eigene | nur eigene |
| Rechnungen, Krankenakte, Fixkosten, Fernseher | ja | nein (auch serverseitig gesperrt) |
| KI | alle Funktionen | nur Lernkarten, Prompt baut der Server |

## Einrichtung (einmalig)
1. **Supabase-Projekt** anlegen, Region Frankfurt. Unter *Authentication › Sign In / Providers › Email* „Allow new users to sign up“ **ausschalten** (nur eingeladene Familienmitglieder).
2. *SQL Editor*: Inhalt von `supabase/schema.sql` ausführen.
3. *Authentication › Users › Add user*: vier Logins mit E-Mail und Passwort anlegen. Danach den Block am Ende von `schema.sql` mit den echten E-Mail-Adressen ausführen.
4. *Authentication › URL Configuration*: Site URL auf die GitHub-Pages-Adresse setzen (für „Passwort vergessen“).
5. `config.js`: Project URL und Publishable key eintragen (bereits erledigt).
6. GitHub: *Settings › Pages › Deploy from branch › main / (root)*.
7. KI (optional): Anthropic-API-Schlüssel mit Ausgabenlimit anlegen, dann
   ```
   supabase secrets set ANTHROPIC_API_KEY=...
   supabase functions deploy ki
   ```

8. **Phase 1 (v17):** `supabase/migrations/2026-12-18_phase1_berechtigungen.sql` im SQL Editor ausführen (legt zuerst eine Sicherungskopie an, mehrfach ausführbar). Details in `docs/phase-1.md`.
9. **Phase 2 (v19):** `supabase/migrations/2026-12-18_phase2_aufgaben_dokumente.sql` im SQL Editor ausführen (setzt Phase 1 voraus, mehrfach ausführbar). Übernimmt Ämter und Fristen in die neue Aufgabenverwaltung und legt den Speicher `dokumente` an. Details in `docs/phase-2.md`.
10. **v20/v21 (Krankenakte von Hand, Phase 3):** kein SQL nötig. Details in `docs/phase-3.md`.
11. **Phase 4 (v22/v23):** Teil A (Kalender) braucht kein SQL. Für Teil B `supabase/migrations/2026-12-18_phase4_noten.sql` im SQL Editor ausführen (Noten nur für Eltern und die eigene Person) und die Edge Function `ki` mit der neuen `supabase/functions/ki/index.ts` neu deployen (Klassenstufe, Übungsaufgaben). Details in `docs/phase-4a.md` und `docs/phase-4b.md`.
12. **Phase 5 (v24):** kein SQL nötig. Details in `docs/phase-5.md`.
13. **Phase 6 (v25):** `supabase/migrations/2026-12-18_phase6_dokumente.sql` im SQL Editor ausführen (Dateien folgen der Freigabe ihres Dokuments). Details in `docs/phase-6.md`.
14. **Phase 7 (v26):** kein SQL, kein Deploy. Details in `docs/phase-7.md`.
15. **Phase 8 (v27):** `supabase/migrations/2026-12-18_phase8_taschengeld.sql` im SQL Editor ausführen. Details in `docs/phase-8.md`. Gesamtreihenfolge und Prüfliste: `docs/einspielen.md`.
16. **Tageswetter (v29):** kein SQL, kein Deploy. Details in `docs/wetter.md`.

16. **Stundenplan aus Untis (v30):** Edge Function `untis` deployen, kein SQL, kein Secret. Details in `docs/untis.md`.
17. **Monatsaktion und Tage tauschen (v31):** kein SQL, kein Deploy. Details in `docs/monatsaktion.md`.
18. **Eigene Icons und Kachelbeschriftung (v32):** kein SQL, kein Deploy. Neue Icons `ic-aufg`, `ic-assist`, `ic-pinn`, `ic-dinge`.
19. **Weitere eigene Icons (v33):** kein SQL, kein Deploy. `ic-schule`, `ic-doks`, `ic-geld`, `ic-reise`, `ic-woche`; jeder Bereich hat jetzt ein eigenes Icon.
20. **„Mehr“ scrollt, Kacheln verschiebbar (v34):** kein SQL, kein Deploy. Kachel lange drücken und ziehen (oder „Anordnen“ tippen); die Reihenfolge gilt je Person und steht in `einstellungen/cockpit_<person>` im Feld `kacheln`.
21. **Fernseher sperren (v35):** `supabase/migrations/2026-12-25_tv_fernsperre.sql` im SQL Editor ausführen. Details und Schnittstelle für den Fernseher in `docs/tv-fernsperre.md`.

9. Kalender-Abos: `supabase/kalender.sql` ausführen und Funktion `belegt` deployen; danach in der App unter Kalender › „Kalender verbinden“ Links eintragen. Alternativ/zusätzlich: In Outlook Web den Kalender mit „Kann sehen, wann ich beschäftigt bin“ veröffentlichen, den ICS-Link als Secret `BELEGT_ICS` hinterlegen, z. B. `{"daniel":["https://outlook.office365.com/.../calendar.ics","webcal://…icloud.com/published/…"]}` (mehrere Kalender pro Person möglich, auch iCloud). Mit Details statt nur „Belegt“, z. B. SpielerPlus: `{"finn":[{"url":"webcal://…","details":true,"art":"Handball"}]}`, und die Funktion `belegt` deployen. Der Link kommt nie ins Repo. Die App zeigt nur graue „Belegt“-Blöcke, ohne Titel und Ort.

## Auf das iPad
Safari öffnen, App-Adresse aufrufen, Teilen › „Zum Home-Bildschirm“. Einmal anmelden, die Anmeldung bleibt gespeichert.

## Tests
- Datenbankregeln: `tests/db/run.sh` (braucht ein lokales PostgreSQL; nutzt nur Beispieldaten)
- Oberfläche: `node tests/app/test.mjs`, `node tests/app/test-monat.mjs`, `node tests/app/test-mehr.mjs` und `node tests/app/test-tv.mjs` (Playwright, Beispieldaten, kein Netz)

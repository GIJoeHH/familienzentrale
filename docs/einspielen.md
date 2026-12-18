# Einspielen von Phase 4 bis 8 (v22 bis v27)

Alles liegt in einem Pull Request (PR 4). Erst Supabase, dann mergen.

## Schon erledigt
- Phase 4: `2026-12-18_phase4_noten.sql` ausgeführt, Edge Function `ki` neu deployt.

## Reihenfolge
1. **SQL Phase 6** im Supabase SQL Editor ausführen: `supabase/migrations/2026-12-18_phase6_dokumente.sql` (Dateien der Dokumente folgen der Freigabe).
2. **SQL Phase 8** ausführen: `supabase/migrations/2026-12-18_phase8_taschengeld.sql` (Taschengeld nur Kind und Eltern, Freigabe durch Eltern).
3. **PR 4 mergen.** Nach 1–2 Minuten ist v27 live. Falls am iPhone noch eine alte Version steht: App schließen und neu öffnen.

Phase 5 und 7 brauchen kein SQL und keinen Deploy. Beide Skripte sind mehrfach ausführbar und ändern keine Daten.

## Prüfliste am iPhone (etwa 5 Minuten)
Als Daniel oder Swantje:
1. Oben steht **v27** und **live**.
2. **Kalender**: Ansicht Tag/Woche umschalten, einen Termin öffnen. Wer holt, Treffpunkt und Zusage sind sichtbar.
3. **Schule** (unter Mehr): Finn und Kjell wählbar, Stundenplan und Noten öffnen sich.
4. **Rechnungen**: Bei einer offenen Rechnung steht „Daten geprüft“ vor dem QR-Code, „Teilzahlung“ ist da. Bei einer Arztrechnung lässt sich „Erstattung“ aufklappen.
5. **Krankenakte**: unter der Körperfigur die Gesundheitsakte mit Medikamentenplan.
6. **Fixkosten**: oben die Vorschau 30/60/90 Tage.
7. **Dokumente**: „+ Neues Dokument oder Vertrag“ öffnet das Formular. Ein bestehendes Dokument lässt sich öffnen.
8. **Assistent**: eine Beispielfrage antippen. Eine Antwort kommt, nichts wird ohne „Ausgewählte ausführen“ gespeichert.
9. **Reisen, Haus und Fahrzeuge, Taschengeld, Pinnwand** öffnen sich ohne Fehlermeldung.

Mit dem Konto von Finn oder Kjell (wichtig):
10. Unter „Mehr“ fehlen **Rechnungen, Krankenakte, Fixkosten und Assistent**.
11. **Schule**: nur die eigene Schulzentrale, keine Noten des Bruders.
12. **Taschengeld**: nur das eigene Buch. Eine Ausgabe buchen: Sie steht unter „Wartet auf die Eltern“, der Kontostand ändert sich nicht.
13. **Dokumente**: Dokumente mit Freigabe „Eltern“ (z. B. Versicherungen) sind nicht zu sehen.
14. **Übersicht**: kein Hinweis auf das eigene Geburtstagsgeschenk, keine Rechnungen, keine Medikamente.

Fällt etwas auf, reicht eine kurze Nachricht mit Bereich und Konto.

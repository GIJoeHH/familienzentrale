# v31: Monatsaktion und Tage tauschen

**Kein SQL, kein Function-Deploy nötig.** Live nach dem Merge.

## Monatsaktion (neuer Bereich)
- Sechs Monate auf einen Blick, vor und zurück blättern. Pro Monat eine Aktion aus der Vorschlagsliste wählen oder direkt neu eintragen.
- Alle vier reichen Vorschläge ein und stimmen mit ♥ ab (jeder nur für sich). Beliebtes steht oben.
- Monate festlegen nur Daniel und Swantje. Das regelt die Oberfläche, nicht die Datenbank.
- Tag gewählt: Die Aktion steht als Familientermin im Kalender (`termine/aktion_<JJJJ-MM>`). Der Tag wird nur dort gespeichert, Änderungen im Kalender wirken also auch hier.
- Übersicht: Karte mit diesem und nächstem Monat (ausblendbar). Hinweis für die Eltern, solange der Monat offen ist, ab dem 21. für den nächsten.
- Daten: `aktionsideen` {text, notiz, von, mag[]}, `monatsaktionen/<JJJJ-MM>` {idee, titel}.

## Essen: Tage tauschen
- „Tage tauschen“ antippen, dann die Tage der Reihe nach: Mo, Di, Do und wieder Mo ergibt Mo → Di → Do → Mo. Zwei Tage: Mo, Di, „fertig“.
- Ein leerer Zieltag beendet die Runde, der erste Tag wird frei. Geht auch über Wochen hinweg.
- Gespeichert wird am Ende in einem Schritt (`db.setAlle`), danach gibt es „Rückgängig“.

## Behoben
- War zuletzt Schule, Dokumente, Pinnwand, Reisen, Haus & Fahrzeuge, Taschengeld, Wochenbericht oder Assistent offen, blieb die App beim nächsten Start bei „verbinde …“ hängen.
- Die Essenskarte der Übersicht aktualisiert sich jetzt sofort, wenn sich der Plan ändert.

# Tageswetter mit Tipps für Finn und Kjell (v29)

Neue Karte „Wetter in Hamburg“ auf der Übersicht, direkt über „Mein Tag“. Lässt sich unter „Übersicht anpassen“ ausblenden.

**Kein SQL, kein Function-Deploy nötig.** Live nach dem Merge.

## Was die Karte zeigt
- Aktuelle Temperatur, Wetterlage, Tiefst-/Höchstwert und Regenwahrscheinlichkeit.
- Tipp für Finn und Kjell (in ihrer eigenen Ansicht „Dein Tipp“): Bus oder Fahrrad, welche Jacke, und ob Mütze, Schal und Handschuhe nicht nötig, empfohlen oder dringend empfohlen sind.
- Ab 17 Uhr gilt der Tipp für morgen früh.
- Schultage: Hinweg 7–8 Uhr und Heimweg 13–16 Uhr. Wochenende und Urlaubsmodus: 10–12 und 13–17 Uhr, mit Hinweis „keine Schule“.

## Regeln
- **Bus** bei Gewitter, Schnee oder Glätte (gefrierender Regen, Nässe bei höchstens 1 °C), Sturmböen ab 55 km/h oder kräftigem Regen (ab 2 mm im Zeitfenster, oder ab 70 % mit 0,8 mm). Zählt für Hin- und Heimweg, weil das Rad auch wieder nach Hause muss. Der Grund steht dabei, z. B. „Sturmböen bis 62 km/h mittags“.
- Sonst **Fahrrad**, bei Schauern mit Hinweis auf Regensachen, bei trockenem Frost mit Glätte-Hinweis.
- **Jacke und Mütze/Schal/Handschuhe** nach der niedrigsten gefühlten Temperatur auf dem Weg, auf dem Fahrrad 3 Grad kälter gerechnet (Fahrtwind):
  - unter 5 ° Winterjacke, unter 11 ° warme Jacke, unter 16 ° leichte Jacke oder Pulli, sonst keine Jacke; bei Regen „am besten wasserdicht“.
  - bis 1 ° Mütze, Schal, Handschuhe **dringend**, bis 6 ° empfohlen, bis 9 ° auf dem Rad Handschuhe.

## Datenquelle und Datenschutz
Open-Meteo (kostenlos, ohne Schlüssel und Konto). Die App fragt nur die Vorhersage für Hamburg-Mitte ab, sendet keine Familiendaten und speichert das Ergebnis 30 Minuten auf dem Gerät. Ohne Verbindung steht „Wetter gerade nicht erreichbar“, alles andere läuft normal weiter.

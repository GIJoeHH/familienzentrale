# v28: iCloud-Kalender verbinden

**Problem:** Beim Eintragen eines iCloud-Links wurde das Feld geleert, aber es kamen keine Termine. Die App speicherte jeden Link ungeprüft. Ob dahinter wirklich ein Kalender lag, sah man nicht.

**Änderungen**
- Bevor ein Link gespeichert wird, prüft die Edge Function `belegt` ihn (`{pruefen: url}`): Ist er erreichbar, liefert er einen Kalender (VCALENDAR), und wie viele Termine kommen in den nächsten 60 Tagen? Ist der Link kaputt, bleibt er im Feld stehen und die App zeigt den Grund an.
- iCloud-Einladungslinks (`https://www.icloud.com/...`) erkennt die App und erklärt, wo der richtige Link steht: „Öffentlicher Kalender“, beginnt mit `webcal://`.
- Kopiert man den Link mit Text drumherum, wird er trotzdem richtig herausgelöst.
- Jede Verbindung hat jetzt einen Knopf „Prüfen“.
- Die Abfrage sendet einen normalen User-Agent und einen Accept-Header (`text/calendar`) und folgt Weiterleitungen. Weiterleitungen gibt es bei iCloud öfter, weil die Server wechseln.
- Termine, die als „frei“ markiert sind (TRANSP:TRANSPARENT), erscheinen jetzt bei Kalendern „mit Titel und Ort“. iCloud markiert zum Beispiel ganztägige Termine standardmäßig so. Bei „nur belegt“ bleiben sie wie bisher ausgeblendet.

**Einspielen:** Die Edge Function `belegt` neu deployen. SQL ist nicht nötig. Ohne den Redeploy speichert die App den Link wie bisher, aber ohne Prüfung.

**Tests:** UI-Szenario 14 (Einladungslink, Fehler 404, Link mit Text drumherum, Prüfen-Knopf). Die Function-Logik wurde lokal getestet, mit einem ICS-Server und einem HTML-Server und mit 404.

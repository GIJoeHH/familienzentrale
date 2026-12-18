insert into auth.users values
 ('00000000-0000-0000-0000-00000000000d','d@x'),('00000000-0000-0000-0000-000000000005','s@x'),
 ('00000000-0000-0000-0000-00000000000f','f@x'),('00000000-0000-0000-0000-00000000000c','k@x'),
 ('00000000-0000-0000-0000-0000000000ff','fremd@x');
insert into public.mitglieder values
 ('00000000-0000-0000-0000-00000000000d','daniel','eltern'),('00000000-0000-0000-0000-000000000005','swantje','eltern'),
 ('00000000-0000-0000-0000-00000000000f','finn','kind'),('00000000-0000-0000-0000-00000000000c','kjell','kind');
grant select, insert, update, delete on public.docs, public.mitglieder to authenticated;
-- Beispieldaten wie von der alten App (v16)
insert into public.docs (coll,id,data) values
 ('geburtstage','b1','{"name":"Finn","tag":"03.05.2012","gruppe":"Familie","punkte":["Handball"],"ideen":[{"idee":"Trikot","preis":"60 €"}],"geschenk":"Ball"}'),
 ('geburtstage','b2','{"name":"Oma Inge","tag":"12.01.","gruppe":"Familie","ideen":[],"geschenk":""}'),
 ('geburtstage','b3','{"name":"Finn Müller","tag":"01.02.","gruppe":"Freunde","ideen":[{"idee":"Buch"}]}'),
 ('wuensche','w1','{"text":"Lasagne","von":"finn","status":"offen"}'),
 ('wuensche','w2','{"text":"Pizza","von":"kjell","status":"offen"}'),
 ('einkauf','e1','{"text":"Milch","von":"alle","ok":false}'),
 ('rechnungen','r1','{"absender":"Praxis","betrag":80}'),
 ('fixkosten','fx_telekom','{"empfaenger":"Telekom","betrag":40}'),
 ('lernsets','l1','{"person":"finn","fach":"Mathe","karten":[]}'),
 ('lernsets','l2','{"person":"kjell","fach":"Englisch","karten":[]}'),
 ('termine','t1','{"titel":"Training","datum":"2026-12-19"}');
-- Ämter und Fristen im alten Format (Wochenindex 2972 = Woche ab Mo 14.12.2026)
insert into public.docs (coll,id,data) values
 ('haushalt','h1','{"name":"Müll","rh":"w","wer":"daniel","rot":"0","tag":"4","start":2972}'),
 ('haushalt','h2','{"name":"Bad","rh":"w","wer":"finn","rot":"1","tag":"","start":2972}'),
 ('haushalt','h3','{"name":"Tisch decken","rh":"t","wer":"kjell","rot":"0","tag":""}'),
 ('fristen','f1','{"was":"TÜV Camper","datum":"2027-01-05","wer":"daniel","notiz":"Termin machen"}'),
 ('erledigt','2026-W51_h1','{"von":"daniel"}'),
 ('erledigt','2026-W51_h2','{"von":"finn"}'),
 ('erledigt','2026-12-18_h3','{"von":"kjell"}');

-- Prüfungen der Zugriffsregeln nach der Phase-1-Migration. Bricht beim ersten Fehler ab.
\set ON_ERROR_STOP 1
create or replace function pg_temp.als(p text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', case p
    when 'daniel' then '00000000-0000-0000-0000-00000000000d' when 'swantje' then '00000000-0000-0000-0000-000000000005'
    when 'finn' then '00000000-0000-0000-0000-00000000000f' when 'kjell' then '00000000-0000-0000-0000-00000000000c'
    when 'fremd' then '00000000-0000-0000-0000-0000000000ff' else '' end, false);
end $$;
create or replace function pg_temp.ok(bed boolean, text text) returns void language plpgsql as $$
begin if bed is not true then raise exception 'FEHLER: %', text; end if; raise notice 'ok: %', text; end $$;

-- Migration selbst (als Admin)
select pg_temp.ok((select count(*) from docs_sicherung_20261218) = 18, 'Sicherungskopie mit allen 18 Datensätzen');
select pg_temp.ok(not exists(select 1 from docs where coll='geburtstage' and (data ? 'ideen' or data ? 'geschenk')), 'Geschenkfelder aus geburtstage entfernt');
select pg_temp.ok((select data->>'person' from docs where id='b1') = 'finn', 'Finn als Familienmitglied erkannt');
select pg_temp.ok(coalesce((select data->>'person' from docs where id='b3'),'') = '', 'Finn Müller (Freund) nicht als Familienmitglied erkannt');
select pg_temp.ok((select data->>'fuer' from docs where coll='geschenke' and id='g_b1') = 'finn', 'Geschenk für Finn übernommen');
select pg_temp.ok((select data->>'idee' from docs where id='g_b1') = 'Ball', 'notiertes Geschenk übernommen');
select pg_temp.ok((select count(*) from docs where coll='geschenke') = 2, 'genau 2 Geschenk-Datensätze (auch nach zweitem Lauf)');
select pg_temp.ok((select erstellt_von from docs where id='w1') = 'finn', 'Urheber aus "von" nachgetragen');
select pg_temp.ok((select count(*) from docs_verlauf) = 0, 'Migration schreibt keinen Verlauf (keine alten Geschenkdaten im Verlauf)');

set role authenticated;

-- Finn
select pg_temp.als('finn');
select pg_temp.ok((select count(*) from docs where coll='geschenke') = 1, 'Finn sieht nur das Geschenk für den anderen Finn, nicht seins');
select pg_temp.ok(not exists(select 1 from docs where coll='geschenke' and data->>'fuer'='finn'), 'Finn sieht seine Geschenke nicht');
select pg_temp.ok(not exists(select 1 from docs where coll in ('rechnungen','fixkosten')), 'Finn sieht keine Rechnungen/Fixkosten');
select pg_temp.ok((select count(*) from docs where coll='lernsets') = 1, 'Finn sieht nur eigene Lernkarten');
insert into docs(coll,id,data) values ('einkauf','e2','{"text":"Brot","von":"daniel"}');
select pg_temp.ok((select erstellt_von from docs where id='e2') = 'finn', 'Urheber kommt vom Login, nicht aus "von"');
update docs set data = data || '{"ok":true}' where id='e2';
select pg_temp.ok((select version from docs where id='e2') = 2, 'Version zählt hoch');
delete from docs where id='w2';
select pg_temp.ok(exists(select 1 from docs where id='w2'), 'Finn kann Kjells Wunsch nicht löschen');
delete from docs where id='w1';
select pg_temp.ok(not exists(select 1 from docs where id='w1'), 'Finn kann eigenen Wunsch löschen');
insert into docs(coll,id,data) values ('termine','tp','{"titel":"privat","_sicht":"privat"}');
do $$ begin
  begin update docs set data = data || '{"_sicht":"privat"}' where id='t1'; raise exception 'FEHLER: fremden Eintrag privat gemacht';
  exception when insufficient_privilege then raise notice 'ok: fremden Familien-Eintrag nicht privat machen (Übernahme verhindert)'; end;
end $$;
do $$ begin
  begin insert into docs(coll,id,data) values ('rechnungen','r9','{}'); raise exception 'FEHLER: Kind darf Rechnung anlegen';
  exception when insufficient_privilege then raise notice 'ok: Kind darf keine Rechnung anlegen'; end;
  begin insert into docs(coll,id,data) values ('geschenke','g9','{"fuer":"finn"}');
    raise notice 'ok: Geschenk für sich selbst anlegen ist erlaubt, bleibt aber unsichtbar';
  exception when insufficient_privilege then raise notice 'ok: Geschenk für sich selbst nicht anlegbar'; end;
end $$;
select pg_temp.ok(exists(select 1 from docs_verlauf where id='w1' and aktion='delete'), 'Löschen landet im Verlauf');

-- Kjell
select pg_temp.als('kjell');
select pg_temp.ok(not exists(select 1 from docs where id='tp'), 'Kjell sieht Finns privaten Termin nicht');
select pg_temp.ok((select count(*) from docs where coll='geschenke') >= 2, 'Kjell sieht Geschenke für Finn');
update docs set data = data || '{"_sicht":"personen","_personen":["kjell"]}' where id='tp';
select pg_temp.ok((select count(*) from docs where id='tp') = 0, 'Kjell kann fremden privaten Termin nicht freischalten');

-- Daniel
select pg_temp.als('daniel');
select pg_temp.ok(not exists(select 1 from docs where id='tp'), 'Eltern sehen private Einträge der Kinder nicht');
select pg_temp.ok((select count(*) from docs where coll in ('rechnungen','fixkosten')) = 2, 'Daniel sieht Rechnungen und Fixkosten');
insert into docs(coll,id,data) values ('termine','tpart','{"titel":"Geschenk für Swantje kaufen","_sicht":"partner"}'),
                                     ('termine','tel','{"titel":"Elternabend","_sicht":"eltern"}'),
                                     ('geschenke','gs','{"fuer":"swantje","idee":"Uhr"}');
select pg_temp.ok(exists(select 1 from docs where id='gs'), 'Daniel legt Geschenk für Swantje an');
select pg_temp.ok(exists(select 1 from docs_verlauf), 'Verlauf vorhanden');
select doc_wiederherstellen((select max(nr) from docs_verlauf where id='w1'));
select pg_temp.ok(exists(select 1 from docs where id='w1'), 'Daniel stellt gelöschten Wunsch wieder her');
update docs set data = data || '{"ideen":[{"idee":"geheim"}]}' where id='b2';
select pg_temp.ok(not exists(select 1 from docs where id='b2' and data ? 'ideen'), 'alte App kann keine Geschenkideen mehr in geburtstage schreiben');

-- Swantje
select pg_temp.als('swantje');
select pg_temp.ok(exists(select 1 from docs where id='tpart'), 'Partner-Freigabe: Swantje sieht Daniels Partner-Eintrag');
select pg_temp.ok(exists(select 1 from docs where id='tel'), 'Eltern-Freigabe: Swantje sieht Eltern-Eintrag');
select pg_temp.ok(not exists(select 1 from docs where id='gs'), 'Swantje sieht ihr Geschenk nicht');
select pg_temp.ok(not exists(select 1 from docs_verlauf where coll='geschenke' and data_alt->>'fuer'='swantje'), 'auch nicht im Verlauf');
select pg_temp.als('finn');
select pg_temp.ok(not exists(select 1 from docs where id in ('tpart','tel')), 'Finn sieht Partner- und Eltern-Einträge nicht');
select pg_temp.ok(not exists(select 1 from docs_verlauf where coll in ('rechnungen','fixkosten','geschenke') and (coll<>'geschenke' or data_alt->>'fuer'='finn')), 'Verlauf hält sich an dieselben Regeln');
do $$ begin
  begin perform verlauf_entfernen(1); raise exception 'FEHLER: Kind darf Verlauf löschen';
  exception when others then if sqlerrm like 'FEHLER%' then raise; end if; raise notice 'ok: Kind darf Verlauf nicht endgültig löschen'; end;
end $$;

-- Fremdes Konto ohne Zuordnung
select pg_temp.als('fremd');
select pg_temp.ok((select count(*) from docs) = 0, 'Konto ohne Familienzuordnung sieht nichts');
select pg_temp.ok((select count(*) from docs_verlauf) = 0, 'Konto ohne Familienzuordnung sieht keinen Verlauf');
select pg_temp.als('');
select pg_temp.ok((select count(*) from docs) = 0, 'Ohne Anmeldung nichts sichtbar');
reset role;
\echo 'ALLE PRÜFUNGEN BESTANDEN'

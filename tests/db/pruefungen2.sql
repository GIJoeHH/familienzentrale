-- Prüfungen nach der Phase-2-Migration
\set ON_ERROR_STOP 1
create or replace function pg_temp.als(p text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', case p
    when 'daniel' then '00000000-0000-0000-0000-00000000000d' when 'finn' then '00000000-0000-0000-0000-00000000000f'
    when 'kjell' then '00000000-0000-0000-0000-00000000000c' else '' end, false); end $$;
create or replace function pg_temp.ok(bed boolean, text text) returns void language plpgsql as $$
begin if bed is not true then raise exception 'FEHLER: %', text; end if; raise notice 'ok: %', text; end $$;
select pg_temp.ok((select count(*) from docs where coll='aufgaben') = 4, '3 Ämter + 1 Frist als Aufgaben (auch nach zweitem Lauf)');
select pg_temp.ok(not exists(select 1 from docs where coll in ('haushalt','fristen')), 'alte Ämter/Fristen entfernt');
select pg_temp.ok((select data->>'start' from docs where coll='aufgaben' and id='h1') = '2026-12-18', 'Wochenamt Freitag: Start 18.12.2026');
select pg_temp.ok((select data->'wdh'->>'flex' from docs where coll='aufgaben' and id='h2') = 'true', 'Amt ohne Wochentag = irgendwann in der Woche');
select pg_temp.ok((select data->'rotation' from docs where id='h2' and coll='aufgaben') = '["finn","kjell","daniel","swantje"]', 'Reihum beginnt bei Finn');
select pg_temp.ok((select data->'rotation' from docs where id='h1' and coll='aufgaben') is null, 'ohne Reihum keine Rotation');
select pg_temp.ok((select data->'wdh'->>'art' from docs where id='h3' and coll='aufgaben') = 'taeglich', 'tägliches Amt');
select pg_temp.ok((select data->>'frist' from docs where id='f1' and coll='aufgaben') = 'true' and (select data->>'notiz' from docs where id='f1' and coll='aufgaben') = 'Termin machen', 'Frist mit Notiz übernommen');
select pg_temp.ok(exists(select 1 from docs where coll='erledigt' and id='2026-12-18_h1'), 'Häkchen Wochenamt auf Datum umgestellt');
select pg_temp.ok(exists(select 1 from docs where coll='erledigt' and id='2026-12-14_h2'), 'Häkchen flexibles Amt auf Montag umgestellt');
set role authenticated;
select pg_temp.als('finn');
update docs set data = data || '{"titel":"Bad putzen"}' where coll='aufgaben' and id='h2';
select pg_temp.ok((select doc_update_v('aufgaben','h2','{"prio":"hoch"}', (select version from docs where coll='aufgaben' and id='h2'))) > 0, 'Update mit aktueller Version klappt');
do $$ begin
  begin perform doc_update_v('aufgaben','h2','{"prio":"niedrig"}', 1); raise exception 'FEHLER: veraltete Version angenommen';
  exception when serialization_failure then raise notice 'ok: veraltete Version wird als Konflikt abgelehnt'; end;
end $$;
select pg_temp.ok((select data->>'prio' from docs where coll='aufgaben' and id='h2') = 'hoch', 'Konflikt ändert nichts');
insert into storage.objects(bucket_id,name) values ('dokumente','finn/a.jpg'),('dokumente','familie/b.pdf');
do $$ begin
  begin insert into storage.objects(bucket_id,name) values ('dokumente','kjell/x.jpg'); raise exception 'FEHLER: Finn schreibt in Kjells Ordner';
  exception when insufficient_privilege then raise notice 'ok: Finn kann nicht in Kjells Ordner schreiben'; end;
  begin insert into storage.objects(bucket_id,name) values ('dokumente','eltern/x.pdf'); raise exception 'FEHLER: Finn schreibt in Eltern-Ordner';
  exception when insufficient_privilege then raise notice 'ok: Finn kann nicht in den Eltern-Ordner schreiben'; end;
end $$;
select pg_temp.als('daniel');
insert into storage.objects(bucket_id,name) values ('dokumente','eltern/arztbrief.pdf');
select pg_temp.ok((select count(*) from storage.objects where bucket_id='dokumente') = 3, 'Eltern sehen alle Dokumente');
select pg_temp.als('kjell');
select pg_temp.ok((select count(*) from storage.objects where bucket_id='dokumente') = 1, 'Kjell sieht nur Familien-Ordner (nicht Finns, nicht Eltern)');
select pg_temp.als('');
select pg_temp.ok((select count(*) from storage.objects) = 0, 'ohne Anmeldung keine Dateien');
reset role;
\echo 'PHASE 2: ALLE PRÜFUNGEN BESTANDEN'

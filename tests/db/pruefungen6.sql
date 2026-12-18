-- Phase 6: Dateien der Ablage folgen der Freigabe ihres Dokuments
\set ON_ERROR_STOP on
create or replace function pg_temp.als(p text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', case p
    when 'daniel' then '00000000-0000-0000-0000-00000000000d' when 'swantje' then '00000000-0000-0000-0000-000000000005'
    when 'finn' then '00000000-0000-0000-0000-00000000000f' when 'kjell' then '00000000-0000-0000-0000-00000000000c' else '' end, false); end $$;
create or replace function pg_temp.ok(bed boolean, text text) returns void language plpgsql as $$
begin if bed is not true then raise exception 'FEHLER: %', text; end if; raise notice 'ok: %', text; end $$;
set role authenticated;
select pg_temp.als('swantje');
insert into docs(coll,id,data) values
 ('dokumente','d_priv','{"name":"Privat","datei":"swantje/p.pdf","_sicht":"privat"}'),
 ('dokumente','d_el','{"name":"Versicherung","datei":"eltern/e.pdf","_sicht":"eltern"}'),
 ('dokumente','d_fam','{"name":"Schulbrief","datei":"familie/f.pdf"}'),
 ('dokumente','d_pers','{"name":"Pass Finn","datei":"eltern/pass.pdf","_sicht":"personen","_personen":["finn"]}');
insert into storage.objects(bucket_id,name) values ('dokumente','swantje/p.pdf'),('dokumente','eltern/e.pdf'),('dokumente','familie/f.pdf'),('dokumente','eltern/pass.pdf');
select pg_temp.ok((select count(*) from storage.objects where name in ('swantje/p.pdf','eltern/e.pdf','familie/f.pdf','eltern/pass.pdf')) = 4, 'Swantje sieht ihre eigenen Dateien');
select pg_temp.als('daniel');
select pg_temp.ok(not exists(select 1 from storage.objects where name = 'swantje/p.pdf'), 'Daniel kann Swantjes private Datei nicht öffnen');
select pg_temp.ok(exists(select 1 from storage.objects where name = 'eltern/e.pdf') and exists(select 1 from storage.objects where name = 'familie/f.pdf'), 'Daniel sieht Eltern- und Familiendateien');
select pg_temp.ok(not exists(select 1 from storage.objects where name = 'eltern/pass.pdf'), 'für ausgewählte Personen freigegeben: Daniel nicht dabei');
delete from storage.objects where name = 'swantje/p.pdf';
select pg_temp.als('swantje');
select pg_temp.ok(exists(select 1 from storage.objects where name = 'swantje/p.pdf'), 'Daniel kann Swantjes private Datei nicht löschen');
select pg_temp.als('finn');
select pg_temp.ok(exists(select 1 from storage.objects where name = 'familie/f.pdf') and exists(select 1 from storage.objects where name = 'eltern/pass.pdf'), 'Finn sieht Familiendatei und seinen Pass (für ihn freigegeben)');
select pg_temp.ok(not exists(select 1 from storage.objects where name in ('eltern/e.pdf','swantje/p.pdf')), 'Finn sieht keine Eltern- oder privaten Dateien');
select pg_temp.ok(exists(select 1 from storage.objects where name = 'finn/a.jpg'), 'eigene hochgeladene Datei bleibt sichtbar');
select pg_temp.als('kjell');
select pg_temp.ok(not exists(select 1 from storage.objects where name in ('eltern/pass.pdf','finn/a.jpg')), 'Kjell sieht Finns Pass und Datei nicht');
select pg_temp.als('');
select pg_temp.ok((select count(*) from storage.objects) = 0, 'ohne Anmeldung keine Dateien');
reset role;
\echo 'PHASE 6: ALLE PRÜFUNGEN BESTANDEN'

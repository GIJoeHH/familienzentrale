-- Phase 4b: Noten nur für das Kind selbst und die Eltern
\set ON_ERROR_STOP on
create or replace function pg_temp.als(p text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', case p
    when 'daniel' then '00000000-0000-0000-0000-00000000000d' when 'finn' then '00000000-0000-0000-0000-00000000000f'
    when 'kjell' then '00000000-0000-0000-0000-00000000000c' else '' end, false); end $$;
create or replace function pg_temp.ok(bed boolean, text text) returns void language plpgsql as $$
begin if bed is not true then raise exception 'FEHLER: %', text; end if; raise notice 'ok: %', text; end $$;
set role authenticated;
select pg_temp.als('daniel');
insert into docs(coll,id,data) values ('noten','n1','{"person":"finn","fach":"Mathe","note":2.5,"gewicht":2}'),('noten','n2','{"person":"kjell","fach":"Englisch","note":3,"gewicht":1}');
select pg_temp.ok((select count(*) from docs where coll='noten') = 2, 'Eltern sehen alle Noten');
select pg_temp.als('finn');
select pg_temp.ok((select count(*) from docs where coll='noten') = 1, 'Finn sieht nur eigene Noten');
select pg_temp.ok(not exists(select 1 from docs where coll='noten' and data->>'person'='kjell'), 'Finn sieht Kjells Noten nicht');
do $$ begin
  begin insert into docs(coll,id,data) values ('noten','n3','{"person":"kjell","fach":"Mathe","note":1}'); raise exception 'FEHLER: Finn trägt Note für Kjell ein';
  exception when insufficient_privilege then raise notice 'ok: Finn kann keine Note für Kjell eintragen'; end;
end $$;
insert into docs(coll,id,data) values ('noten','n4','{"person":"finn","fach":"Bio","note":2}');
select pg_temp.ok((select count(*) from docs where coll='noten') = 2, 'Finn kann eigene Note eintragen');
select pg_temp.als('kjell');
select pg_temp.ok((select count(*) from docs where coll='noten') = 1, 'Kjell sieht nur eigene Noten');
select pg_temp.ok((select count(*) from docs where coll='lernsets' and data->>'person'='finn') = 0, 'Lernkarten-Regel unverändert');
reset role;
\echo 'PHASE 4: ALLE PRÜFUNGEN BESTANDEN'

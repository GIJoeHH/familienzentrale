-- Monatsaktion (v31): ohne neue Migration. Kinder schlagen vor und stimmen ab, der Essenstausch speichert mehrere Tage auf einmal
\set ON_ERROR_STOP on
create or replace function pg_temp.als(p text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', case p
    when 'daniel' then '00000000-0000-0000-0000-00000000000d' when 'finn' then '00000000-0000-0000-0000-00000000000f'
    when 'kjell' then '00000000-0000-0000-0000-00000000000c' else '' end, false); end $$;
create or replace function pg_temp.ok(bed boolean, text text) returns void language plpgsql as $$
begin if bed is not true then raise exception 'FEHLER: %', text; end if; raise notice 'ok: %', text; end $$;
set role authenticated;
select pg_temp.als('finn');
insert into docs(coll,id,data) values ('aktionsideen','ai1','{"text":"Escape Room","von":"finn","mag":["finn"]}');
select pg_temp.als('kjell');
select doc_update_v('aktionsideen','ai1','{"mag":["finn","kjell"]}',1);
select pg_temp.als('daniel');
select pg_temp.ok((select jsonb_array_length(data->'mag') from docs where coll='aktionsideen' and id='ai1') = 2, 'Kinder schlagen vor und stimmen ab, Eltern sehen es');
insert into docs(coll,id,data) values ('monatsaktionen','2027-01','{"idee":"ai1","titel":"Escape Room"}');
insert into docs(coll,id,data) values ('plan','2030-01-07','{"gericht":"a","frei":""}');
insert into docs(coll,id,data) values ('plan','2030-01-07','{"gericht":"b","frei":""}'),('plan','2030-01-08','{"gericht":"a","frei":""}')
  on conflict (coll,id) do update set data = excluded.data;
select pg_temp.ok((select string_agg(data->>'gericht', '' order by id) from docs where coll='plan' and id like '2030-01-%') = 'ba', 'Essenstausch in einem Schritt');
select pg_temp.als('finn');
select pg_temp.ok((select data->>'titel' from docs where coll='monatsaktionen' and id='2027-01') = 'Escape Room', 'Kinder sehen die Monatsaktion');
reset role;
\echo 'MONATSAKTION: ALLE PRÜFUNGEN BESTANDEN'

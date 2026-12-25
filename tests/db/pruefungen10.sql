-- TV-Fernsperre (v35): nur Eltern sperren, der Fernseher liest nur seinen Status
\set ON_ERROR_STOP on
create or replace function pg_temp.als(p text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', case p
    when 'daniel' then '00000000-0000-0000-0000-00000000000d' when 'swantje' then '00000000-0000-0000-0000-000000000005'
    when 'finn' then '00000000-0000-0000-0000-00000000000f' else '' end, false); end $$;
create or replace function pg_temp.ok(bed boolean, text text) returns void language plpgsql as $$
begin if bed is not true then raise exception 'FEHLER: %', text; end if; raise notice 'ok: %', text; end $$;
create temp table merk (k text, v text); grant all on merk to anon, authenticated;
set role authenticated;
select pg_temp.als('daniel');
insert into docs(coll,id,data) values ('tv','philips','{"befehl":"sperren","von":"daniel"}');
insert into merk values ('code', tv_koppeln_start());
select pg_temp.ok((select v ~ '^\d{10}$' from merk where k='code'), 'Kopplungscode hat zehn Ziffern');
select pg_temp.als('swantje');
select pg_temp.ok((select data->>'befehl' from docs where coll='tv') = 'sperren', 'Swantje sieht die Sperre');
select pg_temp.als('finn');
select pg_temp.ok(not exists(select 1 from docs where coll='tv'), 'Finn sieht den Bereich nicht');
update docs set data = '{"befehl":"freigeben"}' where coll='tv';
delete from docs where coll='tv';
do $$ begin
  begin insert into docs(coll,id,data) values ('tv','x','{"befehl":"freigeben"}'); raise exception 'FEHLER: Finn schreibt';
  exception when insufficient_privilege then raise notice 'ok: Finn kann nicht schreiben'; end;
  begin insert into docs(coll,id,data) values ('tv','philips','{"befehl":"freigeben"}') on conflict (coll,id) do update set data = excluded.data; raise exception 'FEHLER: Finn gibt frei';
  exception when insufficient_privilege then raise notice 'ok: Finn kann nicht freigeben'; end;
  begin perform doc_update_v('tv','philips','{"befehl":"freigeben"}',null); raise exception 'FEHLER: Finn gibt per Teil-Update frei';
  exception when insufficient_privilege or no_data_found then raise notice 'ok: Teil-Update abgelehnt'; end;
  begin perform tv_koppeln_start(); raise exception 'FEHLER: Finn koppelt';
  exception when insufficient_privilege then raise notice 'ok: Finn kann nicht koppeln'; end;
  begin perform tv_status(); raise exception 'FEHLER: Finn liest Status';
  exception when insufficient_privilege then raise notice 'ok: Finn liest keinen Status'; end;
  begin perform 1 from tv_geraet; raise exception 'FEHLER: Tabelle lesbar';
  exception when insufficient_privilege then raise notice 'ok: Gerätetabelle nicht lesbar'; end;
end $$;
reset role;
select pg_temp.ok((select data->>'befehl' from docs where coll='tv' and id='philips') = 'sperren', 'Sperre steht nach Finns Versuchen unverändert');
-- Der Fernseher (ohne Login)
select pg_temp.als(''); set role anon;
select pg_temp.ok(tv_koppeln('0000000000x') is null, 'falscher Code abgelehnt');
insert into merk select 'key', tv_koppeln(v) from merk where k='code';
select pg_temp.ok((select length(v) = 64 from merk where k='key'), 'Fernseher bekommt einen Schlüssel');
select pg_temp.ok(tv_koppeln((select v from merk where k='code')) is null, 'Code gilt nur einmal');
select pg_temp.ok((tv_abfrage((select v from merk where k='key'), true)->>'gesperrt')::boolean, 'Fernseher sieht die Sperre');
select pg_temp.ok(tv_abfrage('falsch') is null, 'falscher Schlüssel bekommt nichts');
do $$ begin
  begin perform 1 from docs; raise exception 'FEHLER: Fernseher liest Familiendaten';
  exception when insufficient_privilege then raise notice 'ok: Fernseher kommt nicht an die Familiendaten'; end;
  begin perform tv_status(); raise exception 'FEHLER: anon liest Status';
  exception when insufficient_privilege then raise notice 'ok: Status nur mit Login'; end;
end $$;
reset role; set role authenticated; select pg_temp.als('daniel');
select pg_temp.ok((tv_status()->>'gekoppelt')::boolean and (tv_status()->>'sperre_aktiv')::boolean and (tv_status()->>'gesehen_vor_s')::int < 60, 'Kachel sieht: verbunden, Sperre aktiv');
update docs set data = '{"befehl":"freigeben","von":"daniel"}' where coll='tv';
reset role; set role anon;
select pg_temp.ok((a->>'frei')::boolean and not (a->>'gesperrt')::boolean, 'Freigabe kommt an') from tv_abfrage((select v from merk where k='key'), false) a;
reset role;
alter table docs disable trigger docs_stempel; update docs set updated_at = now() - interval '16 minutes' where coll='tv'; alter table docs enable trigger docs_stempel;
set role anon;
select pg_temp.ok(not (a->>'frei')::boolean and not (a->>'gesperrt')::boolean, 'Freigabe verfällt nach 15 Minuten') from tv_abfrage((select v from merk where k='key'), false) a;
reset role; update tv_geraet set code = tv_hash('1234567890'), code_bis = now() - interval '1 second'; set role anon;
select pg_temp.ok(tv_koppeln('1234567890') is null, 'abgelaufener Code abgelehnt');
reset role;
\echo 'TV-FERNSPERRE: ALLE PRÜFUNGEN BESTANDEN'

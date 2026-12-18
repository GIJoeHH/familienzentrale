-- Phase 8: Taschengeld nur für das Kind selbst und die Eltern, Kinder buchen nur „offen“
\set ON_ERROR_STOP on
create or replace function pg_temp.als(p text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', case p
    when 'daniel' then '00000000-0000-0000-0000-00000000000d' when 'finn' then '00000000-0000-0000-0000-00000000000f'
    when 'kjell' then '00000000-0000-0000-0000-00000000000c' else '' end, false); end $$;
create or replace function pg_temp.ok(bed boolean, text text) returns void language plpgsql as $$
begin if bed is not true then raise exception 'FEHLER: %', text; end if; raise notice 'ok: %', text; end $$;
set role authenticated;
select pg_temp.als('daniel');
insert into docs(coll,id,data) values ('taschengeld','regel_finn','{"typ":"regel","person":"finn","betrag":20,"rhythmus":"monat","ab":"2026-01-01","status":"ok"}'),
  ('taschengeld','tk1','{"typ":"buchung","person":"kjell","betrag":5,"status":"ok"}'),('reisen','rs1','{"name":"Ostsee","von":"2027-07-01"}'),('pinnwand','pw1','{"text":"Wildpark?","art":"idee"}');
select pg_temp.ok((select count(*) from docs where coll='taschengeld') = 2, 'Eltern sehen alle Taschengeldbücher');
select pg_temp.als('finn');
select pg_temp.ok((select count(*) from docs where coll='taschengeld') = 1, 'Finn sieht nur sein eigenes Taschengeld');
select pg_temp.ok((select count(*) from docs where coll in ('reisen','pinnwand')) = 2, 'Reisen und Pinnwand sieht die ganze Familie');
insert into docs(coll,id,data) values ('taschengeld','tf1','{"typ":"buchung","person":"finn","betrag":-3,"text":"Eis","status":"offen"}'),('taschengeld','zf1','{"typ":"ziel","person":"finn","name":"Fahrrad","betrag":300}');
select pg_temp.ok(true, 'Finn bucht offen und legt ein Sparziel an');
do $$ begin
  begin insert into docs(coll,id,data) values ('taschengeld','tf2','{"typ":"buchung","person":"finn","betrag":100,"status":"ok"}'); raise exception 'FEHLER: Finn bucht ohne Freigabe';
  exception when insufficient_privilege then raise notice 'ok: Finn kann nicht ohne Freigabe buchen'; end;
  begin insert into docs(coll,id,data) values ('taschengeld','tk2','{"typ":"buchung","person":"kjell","betrag":-1,"status":"offen"}'); raise exception 'FEHLER: Finn bucht für Kjell';
  exception when insufficient_privilege then raise notice 'ok: Finn kann nicht für Kjell buchen'; end;
end $$;
do $$ begin
  begin update docs set data = data || '{"status":"ok"}' where coll='taschengeld' and id='tf1'; raise exception 'FEHLER: Finn gibt selbst frei';
  exception when insufficient_privilege then raise notice 'ok: Freigabe durch Finn abgelehnt'; end;
end $$;
update docs set data = data || '{"betrag":200}' where coll='taschengeld' and id='regel_finn';  -- Regel ist für Finn nicht änderbar: trifft keine Zeile
select pg_temp.als('daniel');
select pg_temp.ok((select data->>'status' from docs where coll='taschengeld' and id='tf1') = 'offen', 'Finn kann seine Buchung nicht selbst freigeben');
select pg_temp.ok((select data->>'betrag' from docs where coll='taschengeld' and id='regel_finn') = '20', 'Finn kann sein Taschengeld nicht erhöhen');
update docs set data = data || '{"status":"ok"}' where coll='taschengeld' and id='tf1';
select pg_temp.ok((select data->>'status' from docs where coll='taschengeld' and id='tf1') = 'ok', 'Eltern geben frei');
select pg_temp.als('kjell');
select pg_temp.ok(not exists(select 1 from docs where coll='taschengeld' and data->>'person'='finn'), 'Kjell sieht Finns Taschengeld nicht');
reset role;
\echo 'PHASE 8: ALLE PRÜFUNGEN BESTANDEN'

-- Familienzentrale · Phase 1: Sicherung, Urheber, Freigabestufen, Geschenkgeheimnis, Änderungsverlauf
-- Einmal im Supabase-Dashboard unter "SQL Editor" komplett ausführen. Mehrfaches Ausführen schadet nicht.
-- Abwärtskompatibel: Die bisherige App (v16) läuft danach unverändert weiter.

-- 0) Sicherung des jetzigen Stands (nur beim ersten Lauf). Ohne Policy ist die Kopie über die App nicht lesbar.
do $$ begin
  if to_regclass('public.docs_sicherung_20261218') is null then
    create table public.docs_sicherung_20261218 as select * from public.docs;
    alter table public.docs_sicherung_20261218 enable row level security;
  end if;
end $$;

-- 1) Neue Spalten: wer hat angelegt / zuletzt geändert, Versionszähler (für spätere Konfliktprüfung)
alter table public.docs add column if not exists erstellt_von  text;
alter table public.docs add column if not exists geaendert_von text;
alter table public.docs add column if not exists version       bigint not null default 1;
alter table public.docs add column if not exists erstellt_at   timestamptz not null default now();

-- Trigger vorübergehend aus, damit Umbauten unten weder Stempel noch Verlauf auslösen
drop trigger if exists docs_stempel on public.docs;
drop trigger if exists docs_verlauf on public.docs;

-- Urheber nachtragen, wo die alte App ihn im Feld "von" gespeichert hat (Einkauf, Wünsche)
update public.docs set erstellt_von = data->>'von'
 where erstellt_von is null and data->>'von' in ('daniel','swantje','finn','kjell');

-- 2) Geschenkgeheimnis: Geschenkideen und notierte Geschenke wandern aus "geburtstage" in "geschenke".
--    Geburtstage von Familienmitgliedern bekommen das Feld person (nur bei eindeutigem Namen).
update public.docs
   set data = data || jsonb_build_object('person', substring(lower(trim(data->>'name')) from '^(daniel|swantje|finn|kjell)'))
 where coll = 'geburtstage' and coalesce(data->>'person','') = ''
   and lower(trim(data->>'name')) ~ '^(daniel|swantje|finn|kjell)( häusler)?$';

insert into public.docs (coll, id, data)
select 'geschenke', 'g_' || id,
       jsonb_build_object(
         'geburtstag', id,
         'fuer',   coalesce(data->>'person', ''),
         'ideen',  coalesce(data->'ideen', '[]'::jsonb),
         'idee',   coalesce(data->>'geschenk', ''),
         'status', case when coalesce(data->>'geschenk','') <> '' then 'planung' else 'idee' end,
         'erstellt', (extract(epoch from now()) * 1000)::bigint)
  from public.docs
 where coll = 'geburtstage'
   and (jsonb_array_length(case when jsonb_typeof(data->'ideen') = 'array' then data->'ideen' else '[]'::jsonb end) > 0
        or coalesce(data->>'geschenk','') <> '')
on conflict (coll, id) do nothing;

update public.docs set data = data - 'ideen' - 'geschenk'
 where coll = 'geburtstage' and (data ? 'ideen' or data ? 'geschenk');

-- 3) Freigabestufen je Datensatz (Feld data._sicht, fehlt es = wie bisher "familie")
--    privat   : nur wer angelegt hat
--    partner  : Urheber + der andere Elternteil (nur bei Einträgen von Eltern)
--    eltern   : Urheber + Daniel und Swantje
--    personen : Urheber + die in data._personen genannten Personen
--    familie  : alle Familienmitglieder (Bereichsregeln gelten trotzdem)
create or replace function public.sicht_ok(d jsonb, urheber text) returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce(case coalesce(d->>'_sicht', 'familie')
     when 'familie'  then true
     when 'privat'   then urheber = public.meine_person()
     when 'partner'  then urheber = public.meine_person()
                          or (public.ist_eltern() and exists(select 1 from public.mitglieder where person = urheber and rolle = 'eltern'))
     when 'eltern'   then urheber = public.meine_person() or public.ist_eltern()
     when 'personen' then urheber = public.meine_person()
                          or (jsonb_typeof(d->'_personen') = 'array' and d->'_personen' ? public.meine_person())
     else false end, false) $$;

-- Lesen: Bereichsregel UND Freigabestufe
create or replace function public.darf_lesen(c text, d jsonb, urheber text) returns boolean
language sql stable security definer set search_path = public as
$$ select case
     when public.meine_person() is null then false
     when not public.sicht_ok(d, urheber) then false
     when c in ('rechnungen','fixkosten','gesundheit') then public.ist_eltern()
     when c = 'lernsets'  then public.ist_eltern() or d->>'person' = public.meine_person()
     when c = 'geschenke' then coalesce(d->>'fuer', '') <> public.meine_person()   -- nie für den Beschenkten
     else true end $$;

-- Schreiben: wer lesen darf; Wünsche ändern/löschen nur Eltern oder wer sie angelegt hat
create or replace function public.darf_schreiben(c text, d jsonb, urheber text) returns boolean
language sql stable security definer set search_path = public as
$$ select public.darf_lesen(c, d, urheber) and case
     when c = 'wuensche' then public.ist_eltern() or urheber is null or urheber = public.meine_person()
     else true end $$;

-- Alte Funktion bleibt für Abwärtskompatibilität erhalten, nutzt aber die neuen Regeln
create or replace function public.darf(c text, d jsonb) returns boolean
language sql stable security definer set search_path = public as
$$ select public.darf_lesen(c, d, null) $$;

drop policy if exists "docs lesen"    on public.docs;
drop policy if exists "docs anlegen"  on public.docs;
drop policy if exists "docs aendern"  on public.docs;
drop policy if exists "docs loeschen" on public.docs;
create policy "docs lesen"    on public.docs for select to authenticated using (public.darf_lesen(coll, data, erstellt_von));
create policy "docs anlegen"  on public.docs for insert to authenticated with check (public.darf_schreiben(coll, data, erstellt_von));
create policy "docs aendern"  on public.docs for update to authenticated
  using (public.darf_schreiben(coll, data, erstellt_von)) with check (public.darf_schreiben(coll, data, erstellt_von));
create policy "docs loeschen" on public.docs for delete to authenticated using (public.darf_schreiben(coll, data, erstellt_von));

-- 4) Stempel: Urheber kommt immer vom Login, nicht aus der App. Urheber bleibt beim Ändern erhalten.
create or replace function public.docs_stempel() returns trigger
language plpgsql security definer set search_path = public as
$$ declare ich text := public.meine_person();
begin
  if new.coll = 'geburtstage' then new.data := new.data - 'ideen' - 'geschenk'; end if;  -- Geschenke nur in "geschenke"
  if tg_op = 'INSERT' then
    new.erstellt_von  := coalesce(ich, new.erstellt_von);
    new.geaendert_von := coalesce(ich, new.geaendert_von);
    new.version := 1; new.erstellt_at := now(); new.updated_at := now();
  else
    new.erstellt_von  := old.erstellt_von;
    new.erstellt_at   := old.erstellt_at;
    new.geaendert_von := coalesce(ich, new.geaendert_von);
    new.version := old.version + 1; new.updated_at := now();
  end if;
  return new;
end $$;
create trigger docs_stempel before insert or update on public.docs
  for each row execute function public.docs_stempel();

-- 5) Änderungsverlauf (90 Tage): alter Stand vor jeder Änderung und jedem Löschen.
--    Lesbar nur für Personen, die auch das Original lesen dürften.
create table if not exists public.docs_verlauf (
  nr           bigint generated always as identity primary key,
  coll         text not null,
  id           text not null,
  aktion       text not null check (aktion in ('update','delete')),
  data_alt     jsonb not null,
  erstellt_von text,
  version      bigint,
  von          text,
  zeit         timestamptz not null default now()
);
create index if not exists docs_verlauf_doc  on public.docs_verlauf (coll, id, zeit desc);
create index if not exists docs_verlauf_zeit on public.docs_verlauf (zeit desc);
alter table public.docs_verlauf enable row level security;
drop policy if exists "verlauf lesen" on public.docs_verlauf;
create policy "verlauf lesen" on public.docs_verlauf for select to authenticated
  using (public.darf_lesen(coll, data_alt, erstellt_von));

create or replace function public.docs_verlauf_schreiben() returns trigger
language plpgsql security definer set search_path = public as
$$ begin
  if tg_op = 'UPDATE' and old.data = new.data then return null; end if;
  insert into public.docs_verlauf (coll, id, aktion, data_alt, erstellt_von, version, von)
  values (old.coll, old.id, lower(tg_op), old.data, old.erstellt_von, old.version, public.meine_person());
  if random() < 0.02 then delete from public.docs_verlauf where zeit < now() - interval '90 days'; end if;
  return null;
end $$;
create trigger docs_verlauf after update or delete on public.docs
  for each row execute function public.docs_verlauf_schreiben();

-- Wiederherstellen eines alten Stands; läuft mit den Rechten des Aufrufers (Zugriffsregeln gelten)
create or replace function public.doc_wiederherstellen(p_nr bigint) returns void
language plpgsql security invoker set search_path = public as
$$ declare v public.docs_verlauf;
begin
  select * into v from public.docs_verlauf where nr = p_nr;
  if not found then raise exception 'Eintrag nicht gefunden oder kein Zugriff'; end if;
  insert into public.docs (coll, id, data) values (v.coll, v.id, v.data_alt)
    on conflict (coll, id) do update set data = excluded.data;
end $$;
revoke execute on function public.doc_wiederherstellen(bigint) from public, anon;
grant execute on function public.doc_wiederherstellen(bigint) to authenticated;

-- Endgültig löschen (z. B. sensible Einträge): nur Eltern, nur Einträge, die sie lesen dürfen
create or replace function public.verlauf_entfernen(p_nr bigint) returns void
language plpgsql security definer set search_path = public as
$$ begin
  if not public.ist_eltern() then raise exception 'Nur für Eltern'; end if;
  delete from public.docs_verlauf where nr = p_nr and public.darf_lesen(coll, data_alt, erstellt_von);
end $$;
revoke execute on function public.verlauf_entfernen(bigint) from public, anon;
grant execute on function public.verlauf_entfernen(bigint) to authenticated;

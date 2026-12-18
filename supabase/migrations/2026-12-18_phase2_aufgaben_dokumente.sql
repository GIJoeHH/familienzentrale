-- Familienzentrale · Phase 2: gemeinsame Aufgaben, Dokumentablage, Konfliktprüfung
-- Voraussetzung: Phase 1 ist ausgeführt. Im Supabase SQL Editor komplett ausführen; mehrfaches Ausführen schadet nicht.
-- Die App ab v19 kommt auch ohne diese Migration zurecht (liest alte Ämter/Fristen), schreibt aber nur noch "aufgaben".

-- 1) Ämter (haushalt) und Fristen werden zu Aufgaben. IDs bleiben gleich, damit Erledigt-Häkchen erhalten bleiben.
--    Altes Wochenmodell: start = Wochenindex (Montag = 1970-01-01 + 7*start - 3 Tage), tag = Wochentag 0..6 oder leer.
create or replace function pg_temp.reihum(wer text) returns jsonb language sql as $$
  select jsonb_agg(p order by (i - coalesce((select j from unnest(array['daniel','swantje','finn','kjell']) with ordinality u(q, j) where q = wer), 1) + 4) % 4)
    from unnest(array['daniel','swantje','finn','kjell']) with ordinality t(p, i) $$;
create or replace function pg_temp.montag(d jsonb) returns date language sql as $$
  select case when jsonb_typeof(d->'start') = 'number'
              then date '1970-01-01' + (7 * (d->>'start')::int - 3)
              else date_trunc('week', now() at time zone 'Europe/Berlin')::date end $$;

insert into public.docs (coll, id, data)
select 'aufgaben', id, jsonb_strip_nulls(jsonb_build_object(
    'titel', data->>'name',
    'kategorie', 'haushalt',
    'wer', coalesce(data->>'wer', ''),
    'rotation', case when data->>'rot' = '1' then pg_temp.reihum(data->>'wer') end,
    'wdh', case when data->>'rh' = 't' then '{"art":"taeglich","n":1}'::jsonb
                else jsonb_build_object('art', 'woechentlich', 'n', 1, 'flex', coalesce(data->>'tag', '') = '') end,
    'start', to_char(pg_temp.montag(data) + case when coalesce(data->>'tag', '') ~ '^[0-6]$' then (data->>'tag')::int else 0 end, 'YYYY-MM-DD'),
    'prio', 'normal', 'teil', '[]'::jsonb, 'alt', 'haushalt',
    'erstellt', data->'erstellt'))
  from public.docs where coll = 'haushalt'
on conflict (coll, id) do nothing;

insert into public.docs (coll, id, data)
select 'aufgaben', id, jsonb_strip_nulls(jsonb_build_object(
    'titel', data->>'was', 'kategorie', 'organisation', 'wer', coalesce(data->>'wer', ''),
    'wdh', '{"art":"einmal"}'::jsonb, 'start', data->>'datum', 'frist', true,
    'notiz', nullif(data->>'notiz', ''), 'prio', 'normal', 'teil', '[]'::jsonb, 'alt', 'fristen',
    'erstellt', data->'erstellt'))
  from public.docs where coll = 'fristen' and coalesce(data->>'datum', '') ~ '^\d{4}-\d\d-\d\d$'
on conflict (coll, id) do nothing;

-- Erledigt-Häkchen der Wochenämter: "2026-W51_<id>" -> "<Datum des Vorkommens>_<id>"
insert into public.docs (coll, id, data)
select 'erledigt',
       to_char(to_date(substring(e.id from '^(\d{4}-W\d\d)'), 'IYYY-"W"IW')
               + case when coalesce(h.data->>'tag', '') ~ '^[0-6]$' then (h.data->>'tag')::int else 0 end, 'YYYY-MM-DD')
         || '_' || h.id,
       e.data
  from public.docs e
  join public.docs h on h.coll = 'haushalt' and e.id = substring(e.id from '^\d{4}-W\d\d') || '_' || h.id
 where e.coll = 'erledigt' and e.id ~ '^\d{4}-W\d\d_'
on conflict (coll, id) do nothing;

-- Alte Datensätze entfernen (Kopie liegt im Änderungsverlauf und in der Sicherung aus Phase 1)
delete from public.docs d where d.coll in ('haushalt', 'fristen')
   and exists (select 1 from public.docs a where a.coll = 'aufgaben' and a.id = d.id);

-- 2) Konfliktprüfung: Teil-Update nur, wenn der Datensatz seit dem Lesen nicht geändert wurde
create or replace function public.doc_update_v(p_coll text, p_id text, p_patch jsonb, p_version bigint) returns bigint
language plpgsql security invoker set search_path = public as
$$ declare v bigint;
begin
  update public.docs set data = data || p_patch
   where coll = p_coll and id = p_id and (p_version is null or version = p_version)
  returning version into v;
  if v is null then
    if exists (select 1 from public.docs where coll = p_coll and id = p_id) then
      raise exception 'Inzwischen von jemand anderem geändert' using errcode = '40001';
    end if;
    raise exception 'Eintrag nicht gefunden oder kein Zugriff' using errcode = 'P0002';
  end if;
  return v;
end $$;
revoke execute on function public.doc_update_v(text, text, jsonb, bigint) from public, anon;
grant execute on function public.doc_update_v(text, text, jsonb, bigint) to authenticated;

-- 3) Dokumentablage: privater Bucket "dokumente", Ordner je Person bzw. "familie"
--    Eltern: alles. Kinder: eigener Ordner und "familie". Metadaten liegen in docs (coll "dokumente") mit Freigabestufe.
insert into storage.buckets (id, name, public) values ('dokumente', 'dokumente', false)
  on conflict (id) do nothing;
drop policy if exists "dokumente zugriff" on storage.objects;
create policy "dokumente zugriff" on storage.objects for all to authenticated
  using (bucket_id = 'dokumente' and public.meine_person() is not null
         and (public.ist_eltern() or (storage.foldername(name))[1] in (public.meine_person(), 'familie')))
  with check (bucket_id = 'dokumente' and public.meine_person() is not null
         and (public.ist_eltern() or (storage.foldername(name))[1] in (public.meine_person(), 'familie')));

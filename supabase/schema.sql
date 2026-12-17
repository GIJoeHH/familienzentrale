-- Familienzentrale: Datenbank-Schema für Supabase
-- Einmal im Supabase-Dashboard unter "SQL Editor" komplett ausführen.

-- 1) Wer gehört zur Familie (Verknüpfung Login -> Person + Rolle)
create table if not exists public.mitglieder (
  user_id uuid primary key references auth.users(id) on delete cascade,
  person  text not null unique check (person in ('daniel','swantje','finn','kjell')),
  rolle   text not null check (rolle in ('eltern','kind'))
);
alter table public.mitglieder enable row level security;

create or replace function public.meine_person() returns text
language sql stable security definer set search_path = public as
$$ select person from public.mitglieder where user_id = auth.uid() $$;

create or replace function public.ist_eltern() returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.mitglieder where user_id = auth.uid() and rolle = 'eltern') $$;

drop policy if exists "mitglieder lesen" on public.mitglieder;
create policy "mitglieder lesen" on public.mitglieder for select to authenticated
  using (public.meine_person() is not null);

-- 2) Alle Daten der App: eine Tabelle, je Bereich eine "coll" (termine, einkauf, haushalt, ...)
create table if not exists public.docs (
  coll       text not null,
  id         text not null,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (coll, id)
);
alter table public.docs enable row level security;
alter table public.docs replica identity full;

-- Wer darf einen Eintrag sehen/ändern?
--  * Rechnungen (inkl. Krankenakte) und Fixkosten: nur Eltern
--  * Lernkarten: Eltern alle, Kinder nur ihre eigenen
--  * alles andere: alle Familienmitglieder
create or replace function public.darf(c text, d jsonb) returns boolean
language sql stable security definer set search_path = public as
$$ select case
     when public.meine_person() is null then false
     when c in ('rechnungen','fixkosten') then public.ist_eltern()
     when c = 'lernsets' then public.ist_eltern() or d->>'person' = public.meine_person()
     else true end $$;

drop policy if exists "docs lesen"   on public.docs;
drop policy if exists "docs anlegen" on public.docs;
drop policy if exists "docs aendern" on public.docs;
drop policy if exists "docs loeschen" on public.docs;
create policy "docs lesen"    on public.docs for select to authenticated using (public.darf(coll, data));
create policy "docs anlegen"  on public.docs for insert to authenticated with check (public.darf(coll, data));
create policy "docs aendern"  on public.docs for update to authenticated using (public.darf(coll, data)) with check (public.darf(coll, data));
create policy "docs loeschen" on public.docs for delete to authenticated using (public.darf(coll, data));

-- Teil-Update (wie "update" in der alten Seite): Felder zusammenführen
create or replace function public.doc_update(p_coll text, p_id text, p_patch jsonb) returns void
language sql security invoker set search_path = public as
$$ update public.docs set data = data || p_patch, updated_at = now() where coll = p_coll and id = p_id $$;

-- Live-Abgleich über alle Geräte
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- 3) Ablage für Rechnungs-Originale (privat, nur Eltern)
insert into storage.buckets (id, name, public) values ('belege','belege', false)
  on conflict (id) do nothing;
drop policy if exists "belege eltern" on storage.objects;
create policy "belege eltern" on storage.objects for all to authenticated
  using (bucket_id = 'belege' and public.ist_eltern())
  with check (bucket_id = 'belege' and public.ist_eltern());

-- 4) Nach dem Anlegen der vier Logins (Authentication > Users) hier zuordnen.
--    E-Mail-Adressen anpassen und diesen Block einzeln ausführen:
-- insert into public.mitglieder (user_id, person, rolle)
-- select id, 'daniel',  'eltern' from auth.users where email = 'DANIEL@EXAMPLE.DE'  union all
-- select id, 'swantje', 'eltern' from auth.users where email = 'SWANTJE@EXAMPLE.DE' union all
-- select id, 'finn',    'kind'   from auth.users where email = 'FINN@EXAMPLE.DE'    union all
-- select id, 'kjell',   'kind'   from auth.users where email = 'KJELL@EXAMPLE.DE';
create table if not exists public.kalender_quellen (
  id       uuid primary key default gen_random_uuid(),
  person   text not null check (person in ('daniel','swantje','finn','kjell')),
  name     text not null default '',
  url      text not null,
  details  boolean not null default false,
  erstellt timestamptz not null default now()
);
alter table public.kalender_quellen enable row level security;
-- Eltern verwalten alle Links, Kinder nur ihre eigenen. Die Links selbst bekommt sonst niemand zu sehen.
drop policy if exists "quellen" on public.kalender_quellen;
create policy "quellen" on public.kalender_quellen for all to authenticated
  using (public.ist_eltern() or person = public.meine_person())
  with check (public.ist_eltern() or person = public.meine_person());

-- Kalender-Abos (SpielerPlus, iCloud, Outlook) direkt in der App verwalten.
-- Einmal im SQL Editor ausführen.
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

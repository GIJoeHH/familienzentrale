-- TV-Fernsperre (v35): Eltern sperren den Fernseher von unterwegs und geben ihn wieder frei.
-- Setzt Phase 1, 4 und 8 voraus. Ändert keine vorhandenen Daten, mehrfach ausführbar.

-- 1) Neuer Bereich "tv": lesen und schreiben nur Eltern (sonst dürften ihn alle vier bearbeiten)
create or replace function public.darf_lesen(c text, d jsonb, urheber text) returns boolean
language sql stable security definer set search_path = public as
$$ select case
     when public.meine_person() is null then false
     when not public.sicht_ok(d, urheber) then false
     when c in ('rechnungen','fixkosten','gesundheit','tv') then public.ist_eltern()
     when c in ('lernsets','noten','taschengeld') then public.ist_eltern() or d->>'person' = public.meine_person()
     when c = 'geschenke' then coalesce(d->>'fuer', '') <> public.meine_person()   -- nie für den Beschenkten
     else true end $$;

-- 2) Der Fernseher selbst. Er hat keinen Familien-Login, nur einen eigenen Schlüssel (hier nur als Hash).
create table if not exists public.tv_geraet (
  id             text primary key check (id = 'philips'),
  schluessel     text,                 -- sha256 des Schlüssels
  code           text,                 -- sha256 des einmaligen Kopplungscodes
  code_bis       timestamptz,
  gekoppelt      timestamptz,
  gesehen        timestamptz,          -- letzte Abfrage
  sperre_aktiv   boolean               -- vom TV gemeldet: PIN-Abfrage gerade auf dem Bildschirm
);
alter table public.tv_geraet enable row level security;   -- keine Regel: direkter Zugriff für niemanden
revoke all on public.tv_geraet from public, anon, authenticated;

create or replace function public.tv_hash(t text) returns text
language sql immutable set search_path = public as $$ select encode(sha256(convert_to(t, 'UTF8')), 'hex') $$;

-- Status für die Kachel (nur Eltern)
create or replace function public.tv_status() returns jsonb
language plpgsql stable security definer set search_path = public as
$$ begin
  if not public.ist_eltern() then raise exception 'Nur für Eltern' using errcode = '42501'; end if;
  return coalesce((select jsonb_build_object('gekoppelt', schluessel is not null, 'gekoppelt_am', floor(extract(epoch from gekoppelt)),
      'gesehen_vor_s', floor(extract(epoch from now() - gesehen)), 'sperre_aktiv', sperre_aktiv)
    from public.tv_geraet where id = 'philips'), '{"gekoppelt":false}'::jsonb);
end $$;

-- Kopplung, Schritt 1: Elternteil holt einen zehnstelligen Code, 10 Minuten gültig, nur einmal verwendbar.
-- Der bisherige Schlüssel gilt weiter, bis ein Fernseher den Code eingelöst hat.
create or replace function public.tv_koppeln_start() returns text
language plpgsql volatile security definer set search_path = public as
$$ declare c text;
begin
  if not public.ist_eltern() then raise exception 'Nur für Eltern' using errcode = '42501'; end if;
  c := lpad((('x' || left(public.tv_hash(gen_random_uuid()::text || gen_random_uuid()::text), 15))::bit(60)::bigint % 10000000000)::text, 10, '0');
  insert into public.tv_geraet (id, code, code_bis) values ('philips', public.tv_hash(c), now() + interval '10 minutes')
    on conflict (id) do update set code = excluded.code, code_bis = excluded.code_bis;
  return c;
end $$;

-- Kopplung, Schritt 2: Der Fernseher tauscht den Code gegen seinen Schlüssel. Ein älterer Schlüssel gilt danach nicht mehr.
create or replace function public.tv_koppeln(p_code text) returns text
language plpgsql volatile security definer set search_path = public as
$$ declare k text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  update public.tv_geraet set schluessel = public.tv_hash(k), code = null, code_bis = null, gekoppelt = now(), gesehen = null, sperre_aktiv = null
   where id = 'philips' and code = public.tv_hash(p_code) and code_bis > now();
  if not found then return null; end if;
  return k;
end $$;

-- Abfrage durch den Fernseher. Antwort null = Schlüssel ungültig.
--   gesperrt : PIN-Abfrage zeigen
--   frei     : "Freigeben" wurde in den letzten 15 Minuten gedrückt; gilt bis zum nächsten Ausschalten
--   stand    : Nummer des Befehls (Millisekunden, Serverzeit). Neue Nummer = neuer Befehl.
create or replace function public.tv_abfrage(p_schluessel text, p_sperre_aktiv boolean default null) returns jsonb
language plpgsql volatile security definer set search_path = public as
$$ declare b text; z timestamptz;
begin
  update public.tv_geraet set gesehen = now(), sperre_aktiv = p_sperre_aktiv
   where id = 'philips' and schluessel = public.tv_hash(p_schluessel);
  if not found then return null; end if;
  select data->>'befehl', updated_at into b, z from public.docs where coll = 'tv' and id = 'philips';
  return jsonb_build_object('gesperrt', coalesce(b = 'sperren', false),
    'frei', coalesce(b = 'freigeben' and z > now() - interval '15 minutes', false),
    'stand', coalesce(floor(extract(epoch from z) * 1000)::bigint, 0));
end $$;

revoke execute on function public.tv_hash(text), public.tv_status(), public.tv_koppeln_start(), public.tv_koppeln(text), public.tv_abfrage(text, boolean) from public, anon, authenticated;
grant execute on function public.tv_status(), public.tv_koppeln_start() to authenticated;
grant execute on function public.tv_koppeln(text), public.tv_abfrage(text, boolean) to anon;

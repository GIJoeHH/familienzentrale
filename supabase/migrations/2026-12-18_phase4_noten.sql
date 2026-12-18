-- Phase 4b: Noten nur für das Kind selbst und die Eltern (wie Lernkarten). Mehrfach ausführbar.
-- Setzt Phase 1 voraus (darf_lesen, sicht_ok). Ändert keine Daten.
create or replace function public.darf_lesen(c text, d jsonb, urheber text) returns boolean
language sql stable security definer set search_path = public as
$$ select case
     when public.meine_person() is null then false
     when not public.sicht_ok(d, urheber) then false
     when c in ('rechnungen','fixkosten','gesundheit') then public.ist_eltern()
     when c in ('lernsets','noten') then public.ist_eltern() or d->>'person' = public.meine_person()
     when c = 'geschenke' then coalesce(d->>'fuer', '') <> public.meine_person()   -- nie für den Beschenkten
     else true end $$;

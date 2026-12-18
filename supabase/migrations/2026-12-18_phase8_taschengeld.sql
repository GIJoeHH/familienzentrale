-- Phase 8: Taschengeldbuch nur für das Kind selbst und die Eltern; Kinder buchen nur „offen“ (Freigabe durch Eltern).
-- Setzt Phase 1 und Phase 4 voraus. Ändert keine Daten, mehrfach ausführbar.
-- Reisen, Haus und Fahrzeuge und Pinnwand sind Familienbereiche (Freigabe über _sicht wie überall).
create or replace function public.darf_lesen(c text, d jsonb, urheber text) returns boolean
language sql stable security definer set search_path = public as
$$ select case
     when public.meine_person() is null then false
     when not public.sicht_ok(d, urheber) then false
     when c in ('rechnungen','fixkosten','gesundheit') then public.ist_eltern()
     when c in ('lernsets','noten','taschengeld') then public.ist_eltern() or d->>'person' = public.meine_person()
     when c = 'geschenke' then coalesce(d->>'fuer', '') <> public.meine_person()   -- nie für den Beschenkten
     else true end $$;

create or replace function public.darf_schreiben(c text, d jsonb, urheber text) returns boolean
language sql stable security definer set search_path = public as
$$ select public.darf_lesen(c, d, urheber) and case
     when c = 'wuensche' then public.ist_eltern() or urheber is null or urheber = public.meine_person()
     -- Kinder: eigene Sparziele frei, Buchungen nur als „offen“; Regel und Freigabe nur Eltern
     when c = 'taschengeld' then public.ist_eltern()
          or (d->>'person' = public.meine_person() and (d->>'typ' = 'ziel' or (d->>'typ' = 'buchung' and d->>'status' = 'offen')))
     else true end $$;

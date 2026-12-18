-- Phase 6: Dateien der Dokumentenablage folgen der Freigabe ihres Dokuments.
-- Setzt Phase 1 (darf_lesen) und Phase 2 (Bucket "dokumente") voraus. Ändert keine Daten, mehrfach ausführbar.
-- Vorher: Eltern konnten jede Datei im Bucket öffnen, auch private Dateien des Partners.
-- Jetzt: Eine Datei darf nur öffnen, wer das zugehörige Dokument (coll "dokumente", Feld datei) lesen darf,
--        oder wer sie selbst hochgeladen hat (für den kurzen Moment zwischen Hochladen und Speichern).

create or replace function public.datei_lesbar(p_name text) returns boolean
language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.docs d
                 where d.coll = 'dokumente' and d.data->>'datei' = p_name
                   and public.darf_lesen(d.coll, d.data, d.erstellt_von)) $$;
revoke execute on function public.datei_lesbar(text) from public, anon;
grant execute on function public.datei_lesbar(text) to authenticated;

drop policy if exists "dokumente zugriff"    on storage.objects;
drop policy if exists "dokumente lesen"      on storage.objects;
drop policy if exists "dokumente hochladen"  on storage.objects;
drop policy if exists "dokumente loeschen"   on storage.objects;

create policy "dokumente lesen" on storage.objects for select to authenticated
  using (bucket_id = 'dokumente' and public.meine_person() is not null
         and (owner_id = auth.uid()::text or public.datei_lesbar(name)));

-- Hochladen wie bisher: Eltern überall, Kinder in den eigenen Ordner und "familie"
create policy "dokumente hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'dokumente' and public.meine_person() is not null
              and (public.ist_eltern() or (storage.foldername(name))[1] in (public.meine_person(), 'familie')));

-- Löschen: wer hochgeladen hat, oder Eltern, sofern sie das Dokument sehen dürfen
create policy "dokumente loeschen" on storage.objects for delete to authenticated
  using (bucket_id = 'dokumente' and public.meine_person() is not null
         and (owner_id = auth.uid()::text or (public.ist_eltern() and public.datei_lesbar(name))));

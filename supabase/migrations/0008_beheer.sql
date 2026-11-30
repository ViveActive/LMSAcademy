-- Beheer van de eigen leeromgeving: modules verwijderen en pdf's opslaan.

-- Beheerders mogen eigen (academy-)modules verwijderen; Huddle-modules blijven staan.
drop policy if exists admin_delete on modules;
create policy admin_delete on modules for delete to authenticated using (is_admin() and source = 'academy');
grant delete on modules to authenticated;

-- Opslag voor pdf's bij lessen. Privé: leden krijgen een tijdelijke downloadlink.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lesstof', 'lesstof', false, 52428800, array['application/pdf'])
on conflict (id) do nothing;

-- Beheerders uploaden, vervangen en verwijderen.
drop policy if exists lesstof_admin on storage.objects;
create policy lesstof_admin on storage.objects for all to authenticated
  using (bucket_id = 'lesstof' and public.is_admin())
  with check (bucket_id = 'lesstof' and public.is_admin());

-- Leden lezen alleen bestanden van lessen die ze zelf mogen zien (de regels op lessons gelden hier ook).
drop policy if exists lesstof_learner on storage.objects;
create policy lesstof_learner on storage.objects for select to authenticated
  using (bucket_id = 'lesstof' and exists (select 1 from public.lessons l where l.file_path = storage.objects.name));

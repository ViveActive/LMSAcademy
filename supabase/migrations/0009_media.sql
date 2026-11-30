-- Afbeeldingen en audio in lessen: zelfde privé-bucket als de pdf's, in de map van de les (lessen/<les-id>/...).
update storage.buckets
set allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/x-wav', 'audio/ogg']
where id = 'lesstof';

-- Leden lezen alle bestanden in de map van een les die ze zelf mogen zien (de regels op lessons gelden hier ook).
drop policy if exists lesstof_learner on storage.objects;
create policy lesstof_learner on storage.objects for select to authenticated
  using (
    bucket_id = 'lesstof'
    and split_part(name, '/', 1) = 'lessen'
    and exists (select 1 from public.lessons l where l.id::text = split_part(storage.objects.name, '/', 2))
  );

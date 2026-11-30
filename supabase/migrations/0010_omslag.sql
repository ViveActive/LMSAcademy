-- Omslagfoto per opleiding (voor de tegelweergave), in de privé-bucket onder opleidingen/<opleiding-id>/.
alter table courses add column if not exists cover_path text;

-- Leden lezen bestanden in de map van een les of opleiding die ze zelf mogen zien
-- (de regels op lessons en courses gelden hier ook).
drop policy if exists lesstof_learner on storage.objects;
create policy lesstof_learner on storage.objects for select to authenticated
  using (
    bucket_id = 'lesstof'
    and (
      (split_part(name, '/', 1) = 'lessen'
        and exists (select 1 from public.lessons l where l.id::text = split_part(storage.objects.name, '/', 2)))
      or
      (split_part(name, '/', 1) = 'opleidingen'
        and exists (select 1 from public.courses c where c.id = split_part(storage.objects.name, '/', 2)))
    )
  );

-- Opbouw per opleiding: met modules, of alleen lessen (dan hangen de lessen onder één verborgen module).
alter table courses add column if not exists use_modules boolean not null default true;

-- De soort van een les volgt voortaan uit de inhoud; bestaande lessen gelijktrekken.
update lessons set kind = case
  when coalesce(trim(video_id), '') <> '' then 'video'
  when file_path ~* '\.pdf$' then 'pdf'
  when file_path ~* '\.(jpg|jpeg|png|webp|gif)$' then 'afbeelding'
  when file_path ~* '\.(mp3|m4a|wav|ogg)$' then 'audio'
  else 'tekst'
end;

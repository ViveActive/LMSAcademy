-- Lessoorten audio en afbeelding, naast video, tekst en pdf. Het bestand staat in lessons.file_path.
alter table lessons drop constraint if exists lessons_kind_check;
alter table lessons add constraint lessons_kind_check
  check (kind in ('video', 'tekst', 'pdf', 'audio', 'afbeelding'));

-- Test: beheer van opleidingen en lesstof door beheerders.
\set ON_ERROR_STOP on
begin;

insert into admins values ('beheer@example.org', 'test');
insert into members (huddle_id, email, first_name) values
  ('email:eva@example.org', 'eva@example.org', 'Eva'), ('email:finn@example.org', 'finn@example.org', 'Finn');
insert into groups (id, name) values ('mt-2027', 'Mastertrainers 2027'), ('ct-zuid', 'Clubtrainers Zuid');
insert into memberships (member_id, group_id) values ('email:eva@example.org', 'mt-2027'), ('email:finn@example.org', 'ct-zuid');
insert into courses (id, name, source) values ('huddle-cursus', 'Uit Huddle', 'huddle');
insert into modules (id, course_id, name, source) values ('huddle-m1', 'huddle-cursus', 'Huddle module', 'huddle');

-- Beheerder bouwt een opleiding op
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","email":"beheer@example.org"}', true);
insert into courses (id, name, source, published) values ('proef', 'Proefopleiding', 'academy', true);
insert into modules (id, course_id, name, source, position) values ('proef-m1', 'proef', 'Start', 'academy', 1),
  ('proef-m2', 'proef', 'Leeg', 'academy', 2);
update modules set name = 'Starten' where id = 'proef-m1';
insert into lessons (id, module_id, title, kind, published, file_path) values
  ('00000000-0000-0000-0000-0000000000a1', 'proef-m1', 'Handout', 'pdf', true, 'lessen/00000000-0000-0000-0000-0000000000a1/handout.pdf'),
  ('00000000-0000-0000-0000-0000000000a2', 'proef-m1', 'Concept', 'pdf', false, 'lessen/00000000-0000-0000-0000-0000000000a2/concept.pdf');
insert into course_access (group_id, course_id) values ('mt-2027', 'proef');
insert into storage.objects (bucket_id, name) values
  ('lesstof', 'lessen/00000000-0000-0000-0000-0000000000a1/handout.pdf'),
  ('lesstof', 'lessen/00000000-0000-0000-0000-0000000000a1/foto-1.jpg'),
  ('lesstof', 'lessen/00000000-0000-0000-0000-0000000000a2/concept.pdf'),
  ('lesstof', 'opleidingen/proef/omslag-1.jpg'),
  ('lesstof', 'opleidingen/huddle-cursus/omslag-1.jpg'),
  ('lesstof', 'modules/proef-m1/foto-1.jpg'),
  ('lesstof', 'modules/huddle-m1/foto-1.jpg');
update modules set cover_path = 'modules/proef-m1/foto-1.jpg' where id = 'proef-m1';
delete from modules where id = 'proef-m2';
insert into lessons (module_id, title, kind, file_path) values
  ('proef-m1', 'Luisteroefening', 'audio', 'lessen/x/oefening.mp3'),
  ('proef-m1', 'Schema', 'afbeelding', 'lessen/x/schema.png');

do $$ begin
  if (select count(*) from storage.buckets where id = 'lesstof' and not public) <> 1 then raise exception 'bucket lesstof ontbreekt of is openbaar'; end if;
  if not (select 'image/jpeg' = any(allowed_mime_types) from storage.buckets where id = 'lesstof') then raise exception 'afbeeldingen niet toegestaan'; end if;
  if not (select 'audio/mpeg' = any(allowed_mime_types) from storage.buckets where id = 'lesstof') then raise exception 'audio niet toegestaan'; end if;
  if exists (select 1 from modules where id = 'proef-m2') then raise exception 'module niet verwijderd'; end if;
  if (select cover_path from modules where id = 'proef-m1') is null then raise exception 'modulefoto niet opgeslagen'; end if;
  if (select name from modules where id = 'proef-m1') <> 'Starten' then raise exception 'module niet hernoemd'; end if;
  if (select count(*) from storage.objects) <> 7 then raise exception 'beheerder ziet niet alle bestanden'; end if;
end $$;

-- Huddle-modules kan zelfs een beheerder niet verwijderen
delete from modules where id = 'huddle-m1';
reset role;
do $$ begin
  if not exists (select 1 from modules where id = 'huddle-m1') then raise exception 'Huddle-module verwijderd'; end if;
end $$;

-- Eva (met toegang) ziet alleen het bestand van de gepubliceerde les en kan niets uploaden
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","email":"eva@example.org"}', true);
do $$ begin
  if (select count(*) from storage.objects) <> 4 then raise exception 'Eva ziet % bestanden (verwacht pdf en foto van de les, de omslag en de modulefoto)', (select count(*) from storage.objects); end if;
  begin
    insert into storage.objects (bucket_id, name) values ('lesstof', 'eva.pdf');
    raise exception 'Eva kon uploaden';
  exception when insufficient_privilege then null;
  end;
  delete from modules where id = 'proef-m1';
  if not found then null; end if;
end $$;
reset role;
do $$ begin
  if not exists (select 1 from modules where id = 'proef-m1') then raise exception 'Eva kon module verwijderen'; end if;
end $$;

-- Finn (geen toegang) ziet geen bestanden
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","email":"finn@example.org"}', true);
do $$ begin
  if (select count(*) from storage.objects) <> 0 then raise exception 'Finn ziet bestanden'; end if;
end $$;
reset role;

select 'ALLE TESTS GESLAAGD';
rollback;

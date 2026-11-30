-- Test: eigen leeromgeving (lessen, toegang, voortgang, beveiliging).
-- Draait in een transactie en laat niets achter.
\set ON_ERROR_STOP on
begin;

insert into admins values ('beheer@example.org', 'test');
insert into members (huddle_id, email, first_name) values
  ('email:eva@example.org', 'eva@example.org', 'Eva'),
  ('email:finn@example.org', 'finn@example.org', 'Finn');
insert into groups (id, name) values ('mt-2027', 'Mastertrainers 2027'), ('ct-zuid', 'Clubtrainers Zuid');
insert into memberships (member_id, group_id) values
  ('email:eva@example.org', 'mt-2027'), ('email:finn@example.org', 'ct-zuid');

insert into courses (id, name, source, published) values
  ('mta-basis', 'Mastertrainer basis', 'academy', true),
  ('mta-concept', 'Nog niet gepubliceerd', 'academy', false);
insert into modules (id, course_id, name, source, position) values
  ('mta-m1', 'mta-basis', 'Didactiek', 'academy', 1),
  ('mta-m2', 'mta-basis', 'Trainingsopbouw', 'academy', 2),
  ('mta-m3', 'mta-concept', 'Concept', 'academy', 1);
insert into lessons (id, module_id, title, kind, position, published, required) values
  ('00000000-0000-0000-0000-000000000011', 'mta-m1', 'Welkom', 'video', 1, true, true),
  ('00000000-0000-0000-0000-000000000012', 'mta-m1', 'Leerdoelen', 'tekst', 2, true, true),
  ('00000000-0000-0000-0000-000000000013', 'mta-m1', 'Extra lezen', 'pdf', 3, true, false),
  ('00000000-0000-0000-0000-000000000014', 'mta-m1', 'Nog in de maak', 'tekst', 4, false, true),
  ('00000000-0000-0000-0000-000000000021', 'mta-m2', 'Opbouw', 'video', 1, true, true),
  ('00000000-0000-0000-0000-000000000031', 'mta-m3', 'Concept', 'tekst', 1, true, true);
insert into course_access (group_id, course_id) values ('mt-2027', 'mta-basis'), ('mt-2027', 'mta-concept');

-- Eva (groep met toegang) als ingelogde gebruiker
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","email":"Eva@Example.org"}', true);

do $$
declare n int;
begin
  if current_member_id() <> 'email:eva@example.org' then raise exception 'Eva niet herkend'; end if;
  select count(*) into n from courses;
  if n <> 1 then raise exception 'Eva ziet % opleidingen (verwacht 1: niet de ongepubliceerde)', n; end if;
  select count(*) into n from lessons;
  if n <> 4 then raise exception 'Eva ziet % lessen (verwacht 4 gepubliceerde)', n; end if;
  select count(*) into n from members;
  if n <> 1 then raise exception 'Eva ziet % leden', n; end if;
  if exists (select 1 from v_member_status where huddle_id <> 'email:eva@example.org') then
    raise exception 'Eva ziet andere leden in het dashboard'; end if;
end $$;

-- Les openen en afronden
select open_lesson('00000000-0000-0000-0000-000000000011');
select complete_lesson('00000000-0000-0000-0000-000000000011');
select complete_lesson('00000000-0000-0000-0000-000000000011');  -- dubbel afronden telt niet dubbel

do $$
declare r record;
begin
  select * into r from module_progress where module_id = 'mta-m1';
  if r.started_at is null or r.completed_at is not null then raise exception 'm1 na 1 les: % %', r.started_at, r.completed_at; end if;
  if (select count(*) from course_progress where course_id = 'mta-basis' and completed_at is null) <> 1 then
    raise exception 'opleiding niet gestart'; end if;
end $$;

-- Verplichte tweede les af: module klaar (optionele pdf en ongepubliceerde les tellen niet)
select complete_lesson('00000000-0000-0000-0000-000000000012');
do $$ begin
  if (select completed_at from module_progress where module_id = 'mta-m1') is null then raise exception 'm1 niet afgerond'; end if;
  if (select completed_at from course_progress where course_id = 'mta-basis') is not null then
    raise exception 'opleiding te vroeg afgerond'; end if;
end $$;

select complete_lesson('00000000-0000-0000-0000-000000000021');
do $$ begin
  if (select completed_at from course_progress where course_id = 'mta-basis') is null then raise exception 'opleiding niet afgerond'; end if;
end $$;

-- Geen toegang tot ongepubliceerde opleiding of ongepubliceerde les
do $$ begin
  begin
    perform complete_lesson('00000000-0000-0000-0000-000000000031');
    raise exception 'les uit ongepubliceerde opleiding toegestaan';
  exception when raise_exception then
    if sqlerrm not like 'Geen toegang%' then raise; end if;
  end;
  begin
    perform open_lesson('00000000-0000-0000-0000-000000000014');
    raise exception 'ongepubliceerde les toegestaan';
  exception when raise_exception then
    if sqlerrm not like 'Geen toegang%' then raise; end if;
  end;
end $$;

-- Leden schrijven nooit rechtstreeks in voortgang
do $$ begin
  begin
    insert into lesson_progress (member_id, lesson_id) values ('email:eva@example.org', '00000000-0000-0000-0000-000000000013');
    raise exception 'directe insert toegestaan';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Finn (groep zonder toegang) ziet niets en kan niets afronden
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","email":"finn@example.org"}', true);
do $$ begin
  if (select count(*) from courses) <> 0 then raise exception 'Finn ziet opleidingen'; end if;
  if (select count(*) from lesson_progress) <> 0 then raise exception 'Finn ziet voortgang van Eva'; end if;
  begin
    perform complete_lesson('00000000-0000-0000-0000-000000000011');
    raise exception 'Finn kon les afronden';
  exception when raise_exception then
    if sqlerrm not like 'Geen toegang%' then raise; end if;
  end;
end $$;

-- Beheerder ziet de voortgang van Eva in de bestaande dashboard-views
select set_config('request.jwt.claims', '{"email":"beheer@example.org"}', true);
do $$
declare r record;
begin
  select * into r from v_member_status where huddle_id = 'email:eva@example.org';
  if r.status <> 'Actief' then raise exception 'Eva status in dashboard %', r.status; end if;
  select * into r from v_course_enrollment where member_id = 'email:eva@example.org' and course_id = 'mta-basis';
  if r.opleiding_status <> 'Afgerond' then raise exception 'Eva opleiding in dashboard %', r.opleiding_status; end if;
  if (select count(*) from v_member_timeline where member_id = 'email:eva@example.org' and onderwerp = 'Welkom') <> 2 then
    raise exception 'tijdlijn mist lesactiviteit'; end if;
end $$;

-- Opnieuw verwerken van Huddle-berichten laat academy-voortgang staan
reset role;
select reprocess_all();
do $$ begin
  if (select count(*) from activity where lesson_id is not null) <> 6 then raise exception 'lesactiviteit gewist'; end if;
  if (select completed_at from course_progress where course_id = 'mta-basis') is null then raise exception 'academy-voortgang gewist'; end if;
end $$;

-- Hulpfuncties niet aan te roepen zonder login
set local role anon;
do $$ begin
  begin
    perform current_member_id();
    raise exception 'anon kan current_member_id aanroepen';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

select 'ALLE TESTS GESLAAGD';
rollback;

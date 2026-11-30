-- Test: toetsen, score, certificaat en afscherming van de juiste antwoorden.
\set ON_ERROR_STOP on
begin;

insert into admins values ('beheer@example.org', 'test');
insert into members (huddle_id, email, first_name, last_name) values
  ('email:eva@example.org', 'eva@example.org', 'Eva', 'Jansen'), ('email:finn@example.org', 'finn@example.org', 'Finn', null);
insert into groups (id, name) values ('mt-2027', 'Mastertrainers 2027'), ('ct-zuid', 'Clubtrainers Zuid');
insert into memberships (member_id, group_id) values ('email:eva@example.org', 'mt-2027'), ('email:finn@example.org', 'ct-zuid');
insert into courses (id, name, source, published) values ('tg', 'Technogym App', 'academy', true);
insert into course_access (group_id, course_id) values ('mt-2027', 'tg');

-- Beheerder maakt een toets met drie vragen
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","email":"beheer@example.org"}', true);
insert into exams (id, course_id, title, pass_pct, published) values ('00000000-0000-0000-0000-00000000e001', 'tg', 'Eindtoets', 60, true);
insert into exam_questions (id, exam_id, position, kind, prompt) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000e001', 1, 'meerkeuze', 'Welke kleur?'),
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000e001', 2, 'waar_onwaar', 'De app is gratis.'),
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-00000000e001', 3, 'meerkeuze', 'Welke twee?');
insert into exam_options (id, question_id, position, label, correct) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 1, 'Rood', false),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1', 2, 'Blauw', true),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a2', 1, 'Waar', true),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a2', 2, 'Niet waar', false),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a3', 1, 'A', true),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000a3', 2, 'B', true),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000a3', 3, 'C', false);
reset role;

-- Eva: ziet de toets zonder antwoorden, kan de antwoorden niet lezen, zakt eerst en slaagt daarna
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","email":"eva@example.org"}', true);
do $$
declare t jsonb; a1 uuid; a2 uuid; n int;
begin
  t := exam_for_learner('00000000-0000-0000-0000-00000000e001');
  if jsonb_array_length(t -> 'questions') <> 3 then raise exception 'Eva ziet niet 3 vragen'; end if;
  if t::text like '%correct%' then raise exception 'antwoorden lekken via exam_for_learner'; end if;
  if not ((t -> 'questions' -> 2 ->> 'multiple')::boolean) then raise exception 'vraag 3 niet als meervoudig gemarkeerd'; end if;
  select count(*) into n from exam_options;
  if n <> 0 then raise exception 'Eva kan exam_options lezen'; end if;
  select count(*) into n from exam_questions;
  if n <> 0 then raise exception 'Eva kan exam_questions direct lezen'; end if;

  -- 1 van 3 goed (vraag 3 half goed telt niet): 33% < 60%
  a1 := submit_exam('00000000-0000-0000-0000-00000000e001',
    '{"00000000-0000-0000-0000-0000000000a1":["00000000-0000-0000-0000-0000000000b2"],
      "00000000-0000-0000-0000-0000000000a2":["00000000-0000-0000-0000-0000000000c2"],
      "00000000-0000-0000-0000-0000000000a3":["00000000-0000-0000-0000-0000000000d1"]}');
  if (select passed from exam_attempts where id = a1) then raise exception 'Eva had moeten zakken'; end if;
  if (select score_pct from exam_attempts where id = a1) <> 33 then raise exception 'score niet 33'; end if;
  if exists (select 1 from certificates) then raise exception 'certificaat na zakken'; end if;

  -- Alles goed
  a2 := submit_exam('00000000-0000-0000-0000-00000000e001',
    '{"00000000-0000-0000-0000-0000000000a1":["00000000-0000-0000-0000-0000000000b2"],
      "00000000-0000-0000-0000-0000000000a2":["00000000-0000-0000-0000-0000000000c1"],
      "00000000-0000-0000-0000-0000000000a3":["00000000-0000-0000-0000-0000000000d2","00000000-0000-0000-0000-0000000000d1"]}');
  if not (select passed from exam_attempts where id = a2) then raise exception 'Eva had moeten slagen'; end if;
  if (select count(*) from certificates where code like 'MTA-____-0001') <> 1 then raise exception 'geen certificaat met nummer'; end if;
  if (certificate_view((select code from certificates)) ->> 'name') <> 'Eva Jansen' then raise exception 'naam op certificaat klopt niet'; end if;

  -- Nogmaals slagen geeft geen tweede certificaat
  perform submit_exam('00000000-0000-0000-0000-00000000e001',
    '{"00000000-0000-0000-0000-0000000000a1":["00000000-0000-0000-0000-0000000000b2"],
      "00000000-0000-0000-0000-0000000000a2":["00000000-0000-0000-0000-0000000000c1"],
      "00000000-0000-0000-0000-0000000000a3":["00000000-0000-0000-0000-0000000000d1","00000000-0000-0000-0000-0000000000d2"]}');
  if (select count(*) from certificates) <> 1 then raise exception 'tweede certificaat uitgegeven'; end if;
  if (select count(*) from exam_attempts) <> 3 then raise exception 'Eva ziet niet haar 3 pogingen'; end if;

  begin
    insert into exam_attempts (exam_id, member_id, score_pct, passed, answers, results)
      values ('00000000-0000-0000-0000-00000000e001', 'email:eva@example.org', 100, true, '{}', '{}');
    raise exception 'Eva kon zelf een poging invoegen';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Finn (geen toegang) kan de toets niet ophalen, niet inleveren en ziet Eva's certificaat niet
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","email":"finn@example.org"}', true);
do $$
begin
  begin
    perform exam_for_learner('00000000-0000-0000-0000-00000000e001');
    raise exception 'Finn kon de toets ophalen';
  exception when raise_exception then
    if sqlerrm not like 'Geen toegang%' then raise; end if;
  end;
  begin
    perform submit_exam('00000000-0000-0000-0000-00000000e001', '{}');
    raise exception 'Finn kon inleveren';
  exception when raise_exception then
    if sqlerrm not like 'Geen toegang%' then raise; end if;
  end;
  if (select count(*) from exams) <> 0 then raise exception 'Finn ziet de toets'; end if;
  if (select count(*) from certificates) <> 0 then raise exception 'Finn ziet certificaten'; end if;
  if certificate_view((select code from certificates limit 1)) is not null then raise exception 'Finn ziet certificaat via functie'; end if;
end $$;
reset role;

-- Ongepubliceerde toets: Eva kan niet inleveren
update exams set published = false;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","email":"eva@example.org"}', true);
do $$
begin
  begin
    perform submit_exam('00000000-0000-0000-0000-00000000e001', '{}');
    raise exception 'inleveren bij concept-toets';
  exception when raise_exception then
    if sqlerrm not like 'Geen toegang%' then raise; end if;
  end;
end $$;
reset role;

select 'ALLE TESTS GESLAAGD';
rollback;

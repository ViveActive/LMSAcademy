-- Bouwblok 3: toets per opleiding (meerkeuze en waar/niet waar, met afbeeldingen) en certificaat bij slagen.
-- De juiste antwoorden staan in exam_options.correct. Deelnemers lezen die tabel nooit direct:
-- ze halen de toets op via exam_for_learner() en leveren in via submit_exam(); de database rekent de score uit.

create table if not exists exams (
  id         uuid primary key default gen_random_uuid(),
  course_id  text not null unique references courses(id) on delete cascade on update cascade,
  title      text not null default 'Eindtoets',
  intro      text,
  pass_pct   int not null default 70 check (pass_pct between 0 and 100),
  published  boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists exam_questions (
  id          uuid primary key default gen_random_uuid(),
  exam_id     uuid not null references exams(id) on delete cascade,
  position    int not null default 0,
  kind        text not null check (kind in ('meerkeuze', 'waar_onwaar')),
  prompt      text not null,
  image_path  text                 -- pad in bucket lesstof, map toetsen/<exam-id>/
);
create index if not exists exam_questions_exam_idx on exam_questions (exam_id, position);

create table if not exists exam_options (
  id          uuid primary key default gen_random_uuid(),
  question_id uuid not null references exam_questions(id) on delete cascade,
  position    int not null default 0,
  label       text not null,
  image_path  text,
  correct     boolean not null default false
);
create index if not exists exam_options_question_idx on exam_options (question_id, position);

create table if not exists exam_attempts (
  id           uuid primary key default gen_random_uuid(),
  exam_id      uuid not null references exams(id) on delete cascade,
  member_id    text not null references members(huddle_id) on delete cascade on update cascade,
  submitted_at timestamptz not null default now(),
  score_pct    int not null,
  passed       boolean not null,
  answers      jsonb not null,     -- {vraag-id: [optie-id, ...]}
  results      jsonb not null      -- {vraag-id: true/false}
);
create index if not exists exam_attempts_member_idx on exam_attempts (member_id, exam_id, submitted_at desc);

-- Certificaten uit de eigen academy komen in de bestaande tabel (dan tellen ze mee op het dashboard)
alter table certificates add column if not exists code text unique;          -- bijv. MTA-2026-0001
alter table certificates add column if not exists attempt_id uuid references exam_attempts(id) on delete set null;
create sequence if not exists certificate_seq;

-- ---------------------------------------------------------------------------
-- Rechten
-- ---------------------------------------------------------------------------
alter table exams enable row level security;
alter table exam_questions enable row level security;
alter table exam_options enable row level security;
alter table exam_attempts enable row level security;

drop policy if exists admin_all on exams;
create policy admin_all on exams for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists admin_all on exam_questions;
create policy admin_all on exam_questions for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists admin_all on exam_options;
create policy admin_all on exam_options for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists admin_read on exam_attempts;
create policy admin_read on exam_attempts for select to authenticated using (is_admin());

-- Deelnemers zien een gepubliceerde toets van een opleiding waar ze toegang toe hebben (zonder antwoorden)
drop policy if exists learner_read on exams;
create policy learner_read on exams for select to authenticated using (published and has_course_access(course_id));
drop policy if exists own_read on exam_attempts;
create policy own_read on exam_attempts for select to authenticated using (member_id = current_member_id());
drop policy if exists own_read on certificates;
create policy own_read on certificates for select to authenticated using (member_id = current_member_id());

revoke all on exams, exam_questions, exam_options, exam_attempts from anon;
grant select, insert, update, delete on exams, exam_questions, exam_options to authenticated;
grant select on exam_attempts to authenticated;

-- Afbeeldingen van een toets: leden lezen de map toetsen/<exam-id>/ van een toets die ze mogen zien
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
      or
      (split_part(name, '/', 1) = 'modules'
        and exists (select 1 from public.modules m where m.id = split_part(storage.objects.name, '/', 2)))
      or
      (split_part(name, '/', 1) = 'toetsen'
        and exists (select 1 from public.exams e where e.id::text = split_part(storage.objects.name, '/', 2)))
    )
  );

-- ---------------------------------------------------------------------------
-- Toets ophalen zonder antwoorden
-- ---------------------------------------------------------------------------
create or replace function exam_for_learner(p_exam_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare e exams;
begin
  select * into e from exams where id = p_exam_id;
  if e.id is null or not (is_admin() or (e.published and has_course_access(e.course_id))) then
    raise exception 'Geen toegang tot deze toets';
  end if;
  return jsonb_build_object(
    'id', e.id, 'course_id', e.course_id, 'title', e.title, 'intro', e.intro, 'pass_pct', e.pass_pct,
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', q.id, 'kind', q.kind, 'prompt', q.prompt, 'image_path', q.image_path,
               'multiple', (select count(*) from exam_options o where o.question_id = q.id and o.correct) > 1,
               'options', coalesce((
                 select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'image_path', o.image_path)
                                  order by o.position, o.id)
                   from exam_options o where o.question_id = q.id), '[]'::jsonb))
             order by q.position, q.id)
        from exam_questions q where q.exam_id = e.id), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------------------
-- Inleveren: score berekenen, poging opslaan, certificaat bij slagen
-- Een vraag is goed als precies de juiste opties zijn gekozen.
-- ---------------------------------------------------------------------------
create or replace function submit_exam(p_exam_id uuid, p_answers jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me text := current_member_id(); e exams; total int; good int := 0; pct int; ok boolean;
  res jsonb := '{}'::jsonb; q record; chosen uuid[]; right_ids uuid[]; att uuid; has_cert boolean;
begin
  if me is null then raise exception 'Geen lid gekoppeld aan deze login'; end if;
  select * into e from exams where id = p_exam_id;
  if e.id is null or not e.published or not has_course_access(e.course_id) then
    raise exception 'Geen toegang tot deze toets';
  end if;

  select count(*) into total from exam_questions where exam_id = e.id;
  if total = 0 then raise exception 'Deze toets heeft nog geen vragen'; end if;

  for q in select id from exam_questions where exam_id = e.id loop
    select coalesce(array_agg(distinct x::uuid), '{}') into chosen
      from jsonb_array_elements_text(coalesce(p_answers -> (q.id::text), '[]'::jsonb)) x;
    select coalesce(array_agg(id), '{}') into right_ids from exam_options where question_id = q.id and correct;
    if cardinality(right_ids) > 0 and chosen @> right_ids and right_ids @> chosen then
      good := good + 1; res := res || jsonb_build_object(q.id::text, true);
    else
      res := res || jsonb_build_object(q.id::text, false);
    end if;
  end loop;

  pct := round(100.0 * good / total);
  ok := pct >= e.pass_pct;
  insert into exam_attempts (exam_id, member_id, score_pct, passed, answers, results)
  values (e.id, me, pct, ok, coalesce(p_answers, '{}'::jsonb), res)
  returning id into att;
  insert into activity (member_id, kind, at) values (me, case when ok then 'toets gehaald' else 'toets niet gehaald' end, now());

  if ok then
    select exists (select 1 from certificates where member_id = me and course_id = e.course_id and code is not null)
      into has_cert;
    if not has_cert then
      insert into certificates (member_id, course_id, name, issued_at, valid_until, code, attempt_id)
      select me, c.id, coalesce(c.certificate_name, c.name), now(), cert_valid_until(c.id, now()),
             'MTA-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('certificate_seq')::text, 4, '0'), att
        from courses c where c.id = e.course_id;
      insert into activity (member_id, kind, at) values (me, 'certificaat behaald', now());
    end if;
  end if;
  return att;
end $$;

-- Gegevens voor het certificaat zelf (eigen certificaat, of elk certificaat voor beheerders)
create or replace function certificate_view(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
           'code', ct.code, 'issued_at', ct.issued_at, 'valid_until', ct.valid_until,
           'name', trim(coalesce(m.first_name, '') || ' ' || coalesce(m.last_name, '')),
           'email', m.email, 'course', c.name, 'certificate_name', ct.name)
    from certificates ct
    join members m on m.huddle_id = ct.member_id
    left join courses c on c.id = ct.course_id
   where ct.code = p_code
     and (ct.member_id = current_member_id() or is_admin())
$$;

revoke execute on function exam_for_learner(uuid), submit_exam(uuid, jsonb), certificate_view(text) from public, anon;
grant execute on function exam_for_learner(uuid), submit_exam(uuid, jsonb), certificate_view(text) to authenticated;

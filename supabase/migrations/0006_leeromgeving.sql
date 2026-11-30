-- Eigen leeromgeving (bouwblok 1): lessen, lesvoortgang, toegang per groep en rollen.
-- Voortgang uit eigen lessen komt in dezelfde tabellen als de Huddle-voortgang
-- (module_progress, course_progress, activity), zodat dashboard en views ongewijzigd werken.

-- ---------------------------------------------------------------------------
-- Bron van opleidingen en modules; publicatie
-- ---------------------------------------------------------------------------
alter table courses add column if not exists source text not null default 'huddle';
alter table courses add column if not exists published boolean not null default false;
alter table modules add column if not exists source text not null default 'huddle';
do $$ begin
  alter table courses add constraint courses_source_chk check (source in ('huddle', 'academy'));
  alter table modules add constraint modules_source_chk check (source in ('huddle', 'academy'));
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Leden: koppeling met login en rol
-- ---------------------------------------------------------------------------
alter table members add column if not exists auth_user_id uuid unique;
alter table members add column if not exists role text not null default 'clubtrainer';
do $$ begin
  alter table members add constraint members_role_chk check (role in ('beheerder', 'mastertrainer', 'clubtrainer'));
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Lessen en lesvoortgang
-- ---------------------------------------------------------------------------
create table if not exists lessons (
  id         uuid primary key default gen_random_uuid(),
  module_id  text not null references modules(id) on delete cascade on update cascade,
  title      text not null,
  position   int not null default 0,
  kind       text not null check (kind in ('video', 'tekst', 'pdf')),
  body       text,                 -- lestekst (Markdown) of toelichting bij video/pdf
  video_id   text,                 -- id in Bunny Stream
  file_path  text,                 -- pad in Supabase Storage
  required   boolean not null default true,   -- telt mee voor afronden van de module
  published  boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists lessons_module_idx on lessons (module_id, position);

create table if not exists lesson_progress (
  member_id    text not null references members(huddle_id) on delete cascade on update cascade,
  lesson_id    uuid not null references lessons(id) on delete cascade,
  started_at   timestamptz not null default now(),
  completed_at timestamptz,
  last_seen_at timestamptz not null default now(),
  primary key (member_id, lesson_id)
);

-- Welke groep toegang heeft tot welke opleiding (betalen volgt in bouwblok 4)
create table if not exists course_access (
  group_id  text not null references groups(id) on delete cascade on update cascade,
  course_id text not null references courses(id) on delete cascade on update cascade,
  since     timestamptz not null default now(),
  primary key (group_id, course_id)
);

-- ---------------------------------------------------------------------------
-- Activiteit: ook gebeurtenissen zonder Huddle-bericht (lessen)
-- Nieuwe kolom id staat achteraan, zodat de bestaande inserts in process_event blijven werken.
-- ---------------------------------------------------------------------------
alter table activity drop constraint if exists activity_pkey;
alter table activity alter column event_id drop not null;
alter table activity add column if not exists id bigserial;
do $$ begin
  alter table activity add primary key (id);
exception when invalid_table_definition then null; end $$;
create unique index if not exists activity_event_idx on activity (event_id);
alter table activity add column if not exists lesson_id uuid references lessons(id) on delete set null;

-- Opnieuw verwerken raakt alleen wat uit Huddle komt, nooit voortgang uit eigen lessen
create or replace function reprocess_all() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  delete from activity where event_id is not null;
  delete from quiz_attempts where event_id is not null;
  delete from certificates where event_id is not null;
  delete from module_progress where module_id in (select id from modules where source = 'huddle');
  delete from course_progress where course_id in (select id from courses where source = 'huddle');
  delete from memberships where since >= (select coalesce(min(received_at), now()) from huddle_events)
    and member_id in (select huddle_id from members);
  for r in select id from huddle_events order by received_at, id loop
    perform process_event(r.id); n := n + 1;
  end loop;
  return n;
end $$;

-- Tijdlijn per lid: ook lesactiviteit
create or replace view v_member_timeline as
select a.member_id, a.at, a.kind,
       coalesce(e.payload #>> '{module,name}', e.payload #>> '{quiz,name}',
                e.payload #>> '{course,name}', e.payload #>> '{certificate,name}', l.title) as onderwerp
from activity a
left join huddle_events e on e.id = a.event_id
left join lessons l on l.id = a.lesson_id;
alter view v_member_timeline set (security_invoker = true);

-- ---------------------------------------------------------------------------
-- Wie is de ingelogde gebruiker, en waar heeft die toegang toe
-- ---------------------------------------------------------------------------
create or replace function current_member_id() returns text
language sql stable security definer set search_path = public as $$
  select huddle_id from members
   where auth_user_id = auth.uid()
      or (auth_user_id is null and email is not null
          and lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')))
   order by (auth_user_id = auth.uid()) desc nulls last
   limit 1
$$;

create or replace function has_course_access(p_course_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or exists (
    select 1
      from course_access ca
      join memberships ms on ms.group_id = ca.group_id
      join courses c on c.id = ca.course_id
     where ca.course_id = p_course_id
       and c.source = 'academy' and c.published
       and ms.member_id = current_member_id()
       and (ms.until is null or ms.until > now())
  )
$$;

-- ---------------------------------------------------------------------------
-- Doorrekenen: lessen -> module -> opleiding (alleen eigen opleidingen)
-- ---------------------------------------------------------------------------
create or replace function rollup_progress(p_member_id text, p_module_id text) returns void
language plpgsql security definer set search_path = public as $$
declare
  c_id text; m_started timestamptz; m_done timestamptz; open_lessons int;
  c_started timestamptz; c_done timestamptz; open_modules int;
begin
  select course_id into c_id from modules where id = p_module_id and source = 'academy';
  if c_id is null then return; end if;

  select min(lp.started_at),
         max(lp.completed_at),
         count(*) filter (where l.required and lp.completed_at is null)
    into m_started, m_done, open_lessons
    from lessons l
    left join lesson_progress lp on lp.lesson_id = l.id and lp.member_id = p_member_id
   where l.module_id = p_module_id and l.published;

  if m_started is null then return; end if;
  insert into module_progress (member_id, module_id, started_at, completed_at)
  values (p_member_id, p_module_id, m_started, case when open_lessons = 0 then m_done end)
  on conflict (member_id, module_id) do update
    set started_at = excluded.started_at, completed_at = excluded.completed_at;

  select min(mp.started_at),
         max(mp.completed_at),
         count(*) filter (where m.required and mp.completed_at is null)
    into c_started, c_done, open_modules
    from modules m
    left join module_progress mp on mp.module_id = m.id and mp.member_id = p_member_id
   where m.course_id = c_id
     and exists (select 1 from lessons l where l.module_id = m.id and l.published);

  insert into course_progress (member_id, course_id, started_at, completed_at)
  values (p_member_id, c_id, c_started, case when open_modules = 0 then c_done end)
  on conflict (member_id, course_id) do update
    set started_at = excluded.started_at, completed_at = excluded.completed_at;
end $$;

-- ---------------------------------------------------------------------------
-- Wat leden zelf mogen doen: een les openen en afronden
-- ---------------------------------------------------------------------------
create or replace function lesson_course_id(p_lesson_id uuid) returns text
language sql stable security definer set search_path = public as $$
  select m.course_id from lessons l join modules m on m.id = l.module_id
   where l.id = p_lesson_id and l.published
$$;

create or replace function open_lesson(p_lesson_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me text := current_member_id(); mod text; is_new boolean;
begin
  if me is null then raise exception 'Geen lid gekoppeld aan deze login'; end if;
  if not has_course_access(lesson_course_id(p_lesson_id)) then raise exception 'Geen toegang tot deze les'; end if;
  update members set auth_user_id = auth.uid() where huddle_id = me and auth_user_id is null and auth.uid() is not null;

  insert into lesson_progress (member_id, lesson_id) values (me, p_lesson_id)
  on conflict (member_id, lesson_id) do update set last_seen_at = now()
  returning (xmax = 0) into is_new;

  if is_new then
    insert into activity (member_id, kind, at, lesson_id) values (me, 'les gestart', now(), p_lesson_id);
  end if;
  select module_id into mod from lessons where id = p_lesson_id;
  perform rollup_progress(me, mod);
end $$;

create or replace function complete_lesson(p_lesson_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me text := current_member_id(); mod text; was_done boolean;
begin
  perform open_lesson(p_lesson_id);
  select completed_at is not null into was_done from lesson_progress where member_id = me and lesson_id = p_lesson_id;
  if was_done then return; end if;

  update lesson_progress set completed_at = now(), last_seen_at = now()
   where member_id = me and lesson_id = p_lesson_id;
  insert into activity (member_id, kind, at, lesson_id) values (me, 'les afgerond', now(), p_lesson_id);
  select module_id into mod from lessons where id = p_lesson_id;
  perform rollup_progress(me, mod);
end $$;

-- ---------------------------------------------------------------------------
-- Beveiliging
-- ---------------------------------------------------------------------------
alter table lessons         enable row level security;
alter table lesson_progress enable row level security;
alter table course_access   enable row level security;
revoke all on lessons, lesson_progress, course_access from anon;

-- Beheerders lezen alles (zelfde regel als de andere tabellen)
drop policy if exists admin_read on lessons;
create policy admin_read on lessons for select to authenticated using (is_admin());
drop policy if exists admin_read on lesson_progress;
create policy admin_read on lesson_progress for select to authenticated using (is_admin());
drop policy if exists admin_read on course_access;
create policy admin_read on course_access for select to authenticated using (is_admin());

-- Beheerders beheren eigen opleidingen, modules, lessen en toegang
drop policy if exists admin_write on lessons;
create policy admin_write on lessons for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists admin_write on course_access;
create policy admin_write on course_access for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists admin_insert on courses;
create policy admin_insert on courses for insert to authenticated with check (is_admin() and source = 'academy');
drop policy if exists admin_update on courses;
create policy admin_update on courses for update to authenticated using (is_admin()) with check (is_admin());
drop policy if exists admin_insert on modules;
create policy admin_insert on modules for insert to authenticated with check (is_admin() and source = 'academy');
grant select, insert, update, delete on lessons, course_access to authenticated;
grant insert, update on courses to authenticated;
grant insert on modules to authenticated;
grant select on lesson_progress to authenticated;

-- Leden zien gepubliceerde eigen opleidingen waar hun groep toegang toe heeft
drop policy if exists learner_read on courses;
create policy learner_read on courses for select to authenticated using (has_course_access(id));
drop policy if exists learner_read on modules;
create policy learner_read on modules for select to authenticated using (has_course_access(course_id));
drop policy if exists learner_read on lessons;
create policy learner_read on lessons for select to authenticated
  using (published and has_course_access((select course_id from modules where id = module_id)));

-- ... en alleen hun eigen gegevens en voortgang
drop policy if exists own_read on members;
create policy own_read on members for select to authenticated using (huddle_id = current_member_id());
drop policy if exists own_read on lesson_progress;
create policy own_read on lesson_progress for select to authenticated using (member_id = current_member_id());
drop policy if exists own_read on module_progress;
create policy own_read on module_progress for select to authenticated using (member_id = current_member_id());
drop policy if exists own_read on course_progress;
create policy own_read on course_progress for select to authenticated using (member_id = current_member_id());

-- Functies: leden mogen alleen lessen openen en afronden; doorrekenen is intern
revoke execute on function rollup_progress(text, text) from public, anon, authenticated;
revoke execute on function open_lesson(uuid), complete_lesson(uuid) from public, anon;
grant execute on function open_lesson(uuid), complete_lesson(uuid) to authenticated;
revoke execute on function current_member_id(), has_course_access(text), lesson_course_id(uuid) from anon;

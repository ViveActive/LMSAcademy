-- Test: toegangsperiode per toegangsniveau (dagen en begin/einddatum) voor opleidingen en kanalen.
\set ON_ERROR_STOP on
begin;

insert into members (huddle_id, email) values
  ('email:a@example.org', 'a@example.org'), ('email:b@example.org', 'b@example.org'),
  ('email:c@example.org', 'c@example.org'), ('email:d@example.org', 'd@example.org');
insert into groups (id, name, access_days, access_from, access_until) values
  ('dagen', '30 dagen', 30, null, null),
  ('periode', 'Periode', null, current_date - 10, current_date + 10),
  ('voorbij', 'Voorbij', null, current_date - 20, current_date - 1),
  ('straks', 'Straks', null, current_date + 5, null);
insert into memberships (member_id, group_id, since) values
  ('email:a@example.org', 'dagen', now() - interval '10 days'),   -- binnen 30 dagen
  ('email:b@example.org', 'dagen', now() - interval '40 days'),   -- verlopen
  ('email:c@example.org', 'periode', now() - interval '400 days'),-- binnen datums
  ('email:d@example.org', 'voorbij', now()),                      -- einddatum voorbij
  ('email:d@example.org', 'straks', now());                       -- nog niet begonnen
insert into courses (id, name, source, published) values ('k1', 'Cursus', 'academy', true);
insert into course_access (group_id, course_id) values ('dagen', 'k1'), ('periode', 'k1'), ('voorbij', 'k1'), ('straks', 'k1');
insert into channels (id, name) values ('00000000-0000-0000-0000-0000000000d1', 'Kanaal');
insert into channel_groups values ('00000000-0000-0000-0000-0000000000d1', 'dagen'), ('00000000-0000-0000-0000-0000000000d1', 'periode'),
  ('00000000-0000-0000-0000-0000000000d1', 'voorbij'), ('00000000-0000-0000-0000-0000000000d1', 'straks');

-- Verwachte uitkomst per lid
create temp table verwacht (email text, ok boolean);
insert into verwacht values ('a@example.org', true), ('b@example.org', false), ('c@example.org', true), ('d@example.org', false);
grant select on verwacht to authenticated;

set local role authenticated;
do $$
declare r record; got_course boolean; got_channel boolean;
begin
  for r in select * from verwacht loop
    perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'email', r.email)::text, true);
    got_course := exists (select 1 from courses where id = 'k1');
    got_channel := exists (select 1 from channels where id = '00000000-0000-0000-0000-0000000000d1');
    if got_course <> r.ok then raise exception 'opleiding voor %: % in plaats van %', r.email, got_course, r.ok; end if;
    if got_channel <> r.ok then raise exception 'kanaal voor %: % in plaats van %', r.email, got_channel, r.ok; end if;
  end loop;
end $$;
reset role;

-- Ongeldige invoer wordt geweigerd
do $$ begin
  begin update groups set access_days = 0 where id = 'dagen'; raise exception 'dagen 0 toegestaan';
  exception when check_violation then null; end;
  begin update groups set access_from = current_date, access_until = current_date - 1 where id = 'periode'; raise exception 'eind voor begin toegestaan';
  exception when check_violation then null; end;
end $$;

-- Zonder periode blijft alles zoals het was
update groups set access_days = null where id = 'dagen';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","email":"b@example.org"}', true);
do $$ begin
  if not exists (select 1 from courses where id = 'k1') then raise exception 'b zou weer toegang moeten hebben'; end if;
end $$;
reset role;

select 'ALLE TESTS GESLAAGD';
rollback;

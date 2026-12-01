-- Test: leden toevoegen, aanmeldlink per groep en eerste inloglink.
\set ON_ERROR_STOP on
begin;

insert into admins (email, note) values ('beheer@example.org', 'test');
insert into members (huddle_id, email, first_name) values ('huddle-1', 'Bestaand@Example.org', 'Bea');
insert into groups (id, name, signup_code, signup_open) values
  ('mt', 'Mastertrainers', 'abcdefgh1234', true), ('dicht', 'Dicht', 'zzzzzzzz9999', false);

-- Beheerder voegt een nieuw en een bestaand lid toe
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","email":"beheer@example.org"}', true);
do $$ begin
  if not admin_add_member('mt', 'Nieuw@Example.org', 'Nina', 'Nieuw') then raise exception 'nieuw lid niet toegevoegd'; end if;
  if admin_add_member('mt', 'nieuw@example.org', '', '') then raise exception 'dubbel lidmaatschap'; end if;
  if not admin_add_member('mt', 'bestaand@example.org', 'X', 'Y') then raise exception 'bestaand lid niet toegevoegd'; end if;
  begin perform admin_add_member('mt', 'geen-adres', 'A', 'B'); raise exception 'ongeldig adres geaccepteerd';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
do $$ begin
  if (select count(*) from members where lower(email) = 'bestaand@example.org') <> 1 then raise exception 'bestaand lid gedupliceerd'; end if;
  if (select first_name from members where huddle_id = 'huddle-1') <> 'Bea' then raise exception 'naam overschreven'; end if;
  if (select member_id from memberships where group_id = 'mt' and member_id like 'huddle%') <> 'huddle-1' then raise exception 'huddle-lid niet hergebruikt'; end if;
end $$;

-- Een gewoon lid mag geen leden toevoegen
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","email":"nieuw@example.org"}', true);
do $$ begin
  begin perform admin_add_member('mt', 'x@example.org', 'X', ''); raise exception 'lid kon lid toevoegen';
  exception when insufficient_privilege then null; end;
  begin perform admin_end_membership('mt', 'huddle-1'); raise exception 'lid kon lidmaatschap beeindigen';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Aanmeldlink (anoniem)
set local role anon;
do $$ begin
  if signup_group_name('abcdefgh1234') <> 'Mastertrainers' then raise exception 'groepsnaam niet zichtbaar'; end if;
  if signup_group_name('zzzzzzzz9999') is not null then raise exception 'dichte link zichtbaar'; end if;
  if signup_group_name('abc') is not null then raise exception 'korte code werkt'; end if;
  perform signup_join('abcdefgh1234', 'Aanmelder@example.org', 'Ada', 'Aan');
  begin perform signup_join('zzzzzzzz9999', 'iemand@example.org', 'Ik', ''); raise exception 'dichte link werkt';
  exception when invalid_parameter_value then null; end;
  begin perform signup_join('abcdefgh1234', 'zonder@example.org', '', ''); raise exception 'zonder voornaam';
  exception when invalid_parameter_value then null; end;
  if not may_request_login('AANMELDER@example.org') then raise exception 'aanmelder mag geen link'; end if;
  if may_request_login('vreemd@example.org') then raise exception 'onbekende mag link'; end if;
  if not may_request_login('beheer@example.org') then raise exception 'beheerder mag geen link'; end if;
  begin perform admin_add_member('mt', 'x@example.org', 'X', ''); raise exception 'anon kon lid toevoegen';
  exception when insufficient_privilege then null; end;
  begin perform member_for_email('x@example.org', 'X', ''); raise exception 'anon kon interne functie gebruiken';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if not exists (select 1 from memberships ms join members m on m.huddle_id = ms.member_id
                  where m.email = 'aanmelder@example.org' and ms.group_id = 'mt') then raise exception 'aanmelder niet in groep'; end if;
end $$;

-- Beheerder beëindigt een lidmaatschap: daarna geen toegang meer
insert into courses (id, name, source, published) values ('k1', 'Cursus', 'academy', true);
insert into course_access values ('mt', 'k1');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","email":"beheer@example.org"}', true);
select admin_end_membership('mt', 'email:nieuw@example.org');
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","email":"nieuw@example.org"}', true);
do $$ begin
  if exists (select 1 from courses where id = 'k1') then raise exception 'toegang na beeindigen'; end if;
end $$;
reset role;

select 'ALLE TESTS GESLAAGD';
rollback;

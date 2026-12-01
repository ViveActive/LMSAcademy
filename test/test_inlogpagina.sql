-- Test: teksten van de inlogpagina zijn openbaar leesbaar en alleen door beheerders aan te passen.
\set ON_ERROR_STOP on
begin;
insert into admins (email, note) values ('beheer@example.org', 'test');

set local role anon;
do $$ begin
  if (select value from site_content where key = 'login_title') <> 'Mastertrainer Academy' then raise exception 'standaardtitel ontbreekt'; end if;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","email":"lid@example.org"}', true);
update site_content set value = 'Gehackt' where key = 'login_title';
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","email":"beheer@example.org"}', true);
do $$ begin
  if (select value from site_content where key = 'login_title') = 'Gehackt' then raise exception 'lid kon tekst aanpassen'; end if;
end $$;
insert into site_content (key, value) values ('login_title', 'Nieuwe titel') on conflict (key) do update set value = excluded.value;
do $$ begin
  if (select value from site_content where key = 'login_title') <> 'Nieuwe titel' then raise exception 'beheerder kon tekst niet aanpassen'; end if;
  begin insert into site_content (key, value) values ('iets_anders', 'x'); raise exception 'onbekende sleutel toegestaan';
  exception when check_violation then null; end;
end $$;
reset role;
select 'ALLE TESTS GESLAAGD';
rollback;

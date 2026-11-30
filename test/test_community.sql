-- Test: kanalen per groep, posten, reageren, emoji's en afscherming.
\set ON_ERROR_STOP on
begin;

insert into admins (email, note, display_name) values ('beheer@example.org', 'test', 'Maarten Beheer');
insert into members (huddle_id, email, first_name, last_name) values
  ('email:eva@example.org', 'eva@example.org', 'Eva', 'Jansen'),
  ('email:finn@example.org', 'finn@example.org', 'Finn', null),
  ('email:oud@example.org', 'oud@example.org', 'Oud', 'Lid');
insert into groups (id, name) values ('mt', 'Mastertrainers'), ('ct', 'Clubtrainers');
insert into memberships (member_id, group_id, until) values
  ('email:eva@example.org', 'mt', null), ('email:finn@example.org', 'ct', null),
  ('email:oud@example.org', 'mt', now() - interval '1 day');

-- Beheerder: kanaal voor mastertrainers, en een aankondigingskanaal (alleen beheerders posten) voor beide groepen
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","email":"beheer@example.org"}', true);
insert into channels (id, name, members_can_post) values
  ('00000000-0000-0000-0000-0000000000c1', 'Mastertrainers', true),
  ('00000000-0000-0000-0000-0000000000c2', 'Aankondigingen', false);
insert into channel_groups values
  ('00000000-0000-0000-0000-0000000000c1', 'mt'), ('00000000-0000-0000-0000-0000000000c2', 'mt'),
  ('00000000-0000-0000-0000-0000000000c2', 'ct');
-- De browser kan geen andere naam of rol invullen
insert into posts (id, channel_id, body, author_name, author_admin) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c2', 'Welkom!', 'Vals', false);
reset role;
do $$ begin
  if (select author_name from posts where id = '00000000-0000-0000-0000-0000000000a1') <> 'Maarten Beheer' then raise exception 'naam beheerder niet ingevuld'; end if;
  if not (select author_admin from posts where id = '00000000-0000-0000-0000-0000000000a1') then raise exception 'beheerder niet herkend'; end if;
end $$;

-- Eva (mastertrainer): ziet beide kanalen, post in het eigen kanaal, niet in aankondigingen; reageert en liket
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","email":"eva@example.org"}', true);
do $$
declare n int;
begin
  select count(*) into n from channels;
  if n <> 2 then raise exception 'Eva ziet % kanalen in plaats van 2', n; end if;
  insert into posts (id, channel_id, body, media_path, media_kind)
  values ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000c1', 'Mijn eerste les!',
          'kanalen/00000000-0000-0000-0000-0000000000c1/11111111-1111-1111-1111-111111111111/foto.jpg', 'afbeelding');
  if (select author_name from posts where id = '00000000-0000-0000-0000-0000000000a2') <> 'Eva Jansen' then raise exception 'naam Eva niet ingevuld'; end if;
  begin
    insert into posts (channel_id, body) values ('00000000-0000-0000-0000-0000000000c2', 'mag niet');
    raise exception 'Eva kon in aankondigingen posten';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into posts (channel_id, body, media_path, media_kind) values ('00000000-0000-0000-0000-0000000000c1', 'x',
      'kanalen/00000000-0000-0000-0000-0000000000c1/22222222-2222-2222-2222-222222222222/foto.jpg', 'afbeelding');
    raise exception 'Eva kon een bestand van een ander koppelen';
  exception when insufficient_privilege then null;
  end;
  insert into post_comments (post_id, body) values ('00000000-0000-0000-0000-0000000000a1', 'Dank je!');
  insert into post_reactions (post_id, emoji) values ('00000000-0000-0000-0000-0000000000a1', '👍'), ('00000000-0000-0000-0000-0000000000a1', '🔥');
  begin
    insert into post_reactions (post_id, emoji) values ('00000000-0000-0000-0000-0000000000a1', '💩');
    raise exception 'onbekende emoji toegestaan';
  exception when check_violation then null;
  end;
  delete from post_reactions where post_id = '00000000-0000-0000-0000-0000000000a1' and emoji = '🔥';
  -- Bericht van de beheerder kan Eva niet verwijderen
  delete from posts where id = '00000000-0000-0000-0000-0000000000a1';
  if not exists (select 1 from posts where id = '00000000-0000-0000-0000-0000000000a1') then raise exception 'Eva verwijderde bericht van beheerder'; end if;
  -- Upload in eigen map mag, in andermans map niet
  insert into storage.objects (bucket_id, name) values ('lesstof', 'kanalen/00000000-0000-0000-0000-0000000000c1/11111111-1111-1111-1111-111111111111/foto.jpg');
  begin
    insert into storage.objects (bucket_id, name) values ('lesstof', 'kanalen/00000000-0000-0000-0000-0000000000c2/11111111-1111-1111-1111-111111111111/x.jpg');
    raise exception 'Eva kon uploaden in aankondigingen';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Finn (clubtrainer): ziet alleen aankondigingen, niet het mastertrainerskanaal of de foto daarin
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-3333-3333-333333333333","email":"finn@example.org"}', true);
do $$
declare n int;
begin
  select count(*) into n from channels;
  if n <> 1 then raise exception 'Finn ziet % kanalen', n; end if;
  select count(*) into n from posts;
  if n <> 1 then raise exception 'Finn ziet % berichten', n; end if;
  select count(*) into n from post_comments;
  if n <> 1 then raise exception 'Finn ziet reactie niet'; end if;
  select count(*) into n from post_reactions;
  if n <> 1 then raise exception 'Finn ziet % emoji in plaats van 1', n; end if;
  select count(*) into n from storage.objects where name like 'kanalen/%';
  if n <> 0 then raise exception 'Finn ziet foto uit ander kanaal'; end if;
  begin
    insert into post_comments (post_id, body) values ('00000000-0000-0000-0000-0000000000a2', 'stiekem');
    raise exception 'Finn kon reageren in ander kanaal';
  exception when insufficient_privilege then null;
  end;
  -- Andermans emoji weghalen lukt niet
  delete from post_reactions;
end $$;
reset role;
do $$ begin
  if (select count(*) from post_reactions) <> 1 then raise exception 'Finn haalde andermans emoji weg'; end if;
end $$;

-- Oud lid (lidmaatschap verlopen): ziet niets
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-4444-444444444444","email":"oud@example.org"}', true);
do $$ begin
  if (select count(*) from channels) <> 0 then raise exception 'oud lid ziet kanalen'; end if;
  if (select count(*) from posts) <> 0 then raise exception 'oud lid ziet berichten'; end if;
end $$;
reset role;

-- Anoniem: geen toegang
set local role anon;
do $$ begin
  perform 1 from posts;
  raise exception 'anon kon posts lezen';
exception when insufficient_privilege then null;
end $$;
reset role;

-- Beheerder verwijdert het bericht van Eva; reacties en emoji's gaan mee
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","email":"beheer@example.org"}', true);
delete from posts where id = '00000000-0000-0000-0000-0000000000a2';
delete from posts where id = '00000000-0000-0000-0000-0000000000a1';
reset role;
do $$ begin
  if exists (select 1 from posts) or exists (select 1 from post_comments) or exists (select 1 from post_reactions) then
    raise exception 'verwijderen door beheerder niet volledig';
  end if;
end $$;

select 'ALLE TESTS GESLAAGD';
rollback;

-- Test: moodboard-kanaal accepteert alleen foto/video met korte omschrijving.
\set ON_ERROR_STOP on
begin;
insert into admins (email, note, display_name) values ('beheer@example.org', 'test', 'Beheer');
insert into members (huddle_id, email, first_name) values ('email:eva@example.org', 'eva@example.org', 'Eva');
insert into groups (id, name) values ('mt', 'Mastertrainers');
insert into memberships (member_id, group_id) values ('email:eva@example.org', 'mt');
insert into channels (id, name, layout) values ('00000000-0000-0000-0000-0000000000c1', 'Inspiratie', 'moodboard');
insert into channel_groups values ('00000000-0000-0000-0000-0000000000c1', 'mt');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","email":"eva@example.org"}', true);
do $$ begin
  insert into posts (channel_id, body, media_path, media_kind) values ('00000000-0000-0000-0000-0000000000c1', 'Mooie opstelling',
    'kanalen/00000000-0000-0000-0000-0000000000c1/11111111-1111-1111-1111-111111111111/a.jpg', 'afbeelding');
  insert into posts (channel_id, body, video_url) values ('00000000-0000-0000-0000-0000000000c1', 'Video', 'https://youtu.be/abcdefghijk');
  begin
    insert into posts (channel_id, body) values ('00000000-0000-0000-0000-0000000000c1', 'alleen tekst');
    raise exception 'tekst zonder foto toegestaan in moodboard';
  exception when check_violation then null;
  end;
  begin
    insert into posts (channel_id, body, media_path, media_kind) values ('00000000-0000-0000-0000-0000000000c1', 'geluid',
      'kanalen/00000000-0000-0000-0000-0000000000c1/11111111-1111-1111-1111-111111111111/a.mp3', 'audio');
    raise exception 'geluid toegestaan in moodboard';
  exception when check_violation then null;
  end;
  begin
    insert into posts (channel_id, body, video_url) values ('00000000-0000-0000-0000-0000000000c1', repeat('x', 281), 'https://youtu.be/abcdefghijk');
    raise exception 'lange omschrijving toegestaan';
  exception when check_violation then null;
  end;
  if (select count(*) from posts) <> 2 then raise exception 'verwacht 2 berichten'; end if;
end $$;
reset role;
select 'ALLE TESTS GESLAAGD';
rollback;

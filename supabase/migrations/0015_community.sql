-- Bouwblok 2: community. Chatkanalen gekoppeld aan groepen. Leden van die groepen lezen het kanaal,
-- posten berichten (tekst, foto, video, geluid), reageren met tekst en geven een emoji.

create table if not exists channels (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  description      text,
  members_can_post boolean not null default true,   -- uit: alleen beheerders posten, leden reageren
  position         int not null default 0,
  created_at       timestamptz not null default now()
);

create table if not exists channel_groups (
  channel_id uuid not null references channels(id) on delete cascade,
  group_id   text not null references groups(id) on delete cascade on update cascade,
  primary key (channel_id, group_id)
);

-- Weergavenaam van een beheerder (beheerders zijn niet altijd lid)
alter table admins add column if not exists display_name text;
update admins set display_name = 'Maarten Schaapherder'
 where lower(email) = 'maarten@viveactive.nl' and display_name is null;

create table if not exists posts (
  id           uuid primary key default gen_random_uuid(),
  channel_id   uuid not null references channels(id) on delete cascade,
  author_user  uuid not null default auth.uid(),
  author_name  text not null default '',
  author_admin boolean not null default false,
  body         text,
  media_path   text,                -- bucket lesstof, map kanalen/<kanaal-id>/<gebruiker-id>/
  media_kind   text check (media_kind in ('afbeelding', 'video', 'audio')),
  video_url    text,                -- YouTube of Vimeo
  created_at   timestamptz not null default now(),
  check (coalesce(trim(body), '') <> '' or media_path is not null or video_url is not null),
  check ((media_path is null) = (media_kind is null))
);
create index if not exists posts_channel_idx on posts (channel_id, created_at desc);

create table if not exists post_comments (
  id           uuid primary key default gen_random_uuid(),
  post_id      uuid not null references posts(id) on delete cascade,
  author_user  uuid not null default auth.uid(),
  author_name  text not null default '',
  author_admin boolean not null default false,
  body         text not null check (trim(body) <> ''),
  created_at   timestamptz not null default now()
);
create index if not exists post_comments_post_idx on post_comments (post_id, created_at);

create table if not exists post_reactions (
  post_id    uuid not null references posts(id) on delete cascade,
  user_id    uuid not null default auth.uid(),
  emoji      text not null check (emoji in ('👍', '❤️', '🔥', '👏', '💪', '😂')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, emoji)
);

-- ---------------------------------------------------------------------------
-- Wie mag wat
-- ---------------------------------------------------------------------------
create or replace function can_access_channel(p_channel_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or exists (
    select 1
      from channel_groups cg
      join memberships ms on ms.group_id = cg.group_id
     where cg.channel_id = p_channel_id
       and ms.member_id = current_member_id()
       and (ms.until is null or ms.until > now())
  )
$$;

create or replace function can_post_channel(p_channel_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or (can_access_channel(p_channel_id)
                        and coalesce((select members_can_post from channels where id = p_channel_id), false))
$$;

-- Naam en rol van de schrijver worden door de database ingevuld, niet door de browser
create or replace function set_post_author() returns trigger
language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  new.author_user := auth.uid();
  if new.author_user is null then raise exception 'Niet ingelogd'; end if;
  new.author_admin := is_admin();
  select nullif(trim(coalesce(first_name, '') || ' ' || coalesce(last_name, '')), '') into nm
    from members where huddle_id = current_member_id();
  if nm is null then
    select display_name into nm from admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''));
  end if;
  new.author_name := coalesce(nm, split_part(coalesce(auth.jwt() ->> 'email', 'Onbekend'), '@', 1));
  new.created_at := now();
  return new;
end $$;

drop trigger if exists posts_author on posts;
create trigger posts_author before insert on posts for each row execute function set_post_author();
drop trigger if exists post_comments_author on post_comments;
create trigger post_comments_author before insert on post_comments for each row execute function set_post_author();

alter table channels enable row level security;
alter table channel_groups enable row level security;
alter table posts enable row level security;
alter table post_comments enable row level security;
alter table post_reactions enable row level security;

drop policy if exists admin_all on channels;
create policy admin_all on channels for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists member_read on channels;
create policy member_read on channels for select to authenticated using (can_access_channel(id));
drop policy if exists admin_all on channel_groups;
create policy admin_all on channel_groups for all to authenticated using (is_admin()) with check (is_admin());

drop policy if exists read on posts;
create policy read on posts for select to authenticated using (can_access_channel(channel_id));
drop policy if exists write on posts;
create policy write on posts for insert to authenticated
  with check (author_user = auth.uid() and can_post_channel(channel_id)
              and (media_path is null or split_part(media_path, '/', 1) = 'kanalen'
                   and split_part(media_path, '/', 2) = channel_id::text
                   and split_part(media_path, '/', 3) = auth.uid()::text));
drop policy if exists remove on posts;
create policy remove on posts for delete to authenticated using (author_user = auth.uid() or is_admin());

drop policy if exists read on post_comments;
create policy read on post_comments for select to authenticated
  using (exists (select 1 from posts p where p.id = post_id and can_access_channel(p.channel_id)));
drop policy if exists write on post_comments;
create policy write on post_comments for insert to authenticated
  with check (author_user = auth.uid()
              and exists (select 1 from posts p where p.id = post_id and can_access_channel(p.channel_id)));
drop policy if exists remove on post_comments;
create policy remove on post_comments for delete to authenticated using (author_user = auth.uid() or is_admin());

drop policy if exists read on post_reactions;
create policy read on post_reactions for select to authenticated
  using (exists (select 1 from posts p where p.id = post_id and can_access_channel(p.channel_id)));
drop policy if exists write on post_reactions;
create policy write on post_reactions for insert to authenticated
  with check (user_id = auth.uid()
              and exists (select 1 from posts p where p.id = post_id and can_access_channel(p.channel_id)));
drop policy if exists remove on post_reactions;
create policy remove on post_reactions for delete to authenticated using (user_id = auth.uid());

revoke all on channels, channel_groups, posts, post_comments, post_reactions from anon;
grant select, insert, update, delete on channels, channel_groups to authenticated;
grant select, insert, delete on posts, post_comments, post_reactions to authenticated;
revoke execute on function can_access_channel(uuid), can_post_channel(uuid), set_post_author() from public, anon;
grant execute on function can_access_channel(uuid), can_post_channel(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Bestanden: kanalen/<kanaal-id>/<gebruiker-id>/<bestand>, in dezelfde privé-bucket
-- ---------------------------------------------------------------------------
update storage.buckets
set allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/x-wav', 'audio/ogg',
  'video/mp4', 'video/webm', 'video/quicktime']
where id = 'lesstof';

drop policy if exists kanalen_read on storage.objects;
create policy kanalen_read on storage.objects for select to authenticated
  using (bucket_id = 'lesstof' and split_part(name, '/', 1) = 'kanalen'
         and exists (select 1 from public.channels c
                      where c.id::text = split_part(storage.objects.name, '/', 2)));
drop policy if exists kanalen_upload on storage.objects;
create policy kanalen_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'lesstof' and split_part(name, '/', 1) = 'kanalen'
              and split_part(name, '/', 3) = auth.uid()::text
              and exists (select 1 from public.channels c
                           where c.id::text = split_part(storage.objects.name, '/', 2)
                             and public.can_post_channel(c.id)));
drop policy if exists kanalen_remove on storage.objects;
create policy kanalen_remove on storage.objects for delete to authenticated
  using (bucket_id = 'lesstof' and split_part(name, '/', 1) = 'kanalen'
         and split_part(name, '/', 3) = auth.uid()::text);

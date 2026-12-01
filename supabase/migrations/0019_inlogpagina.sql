-- Teksten en foto van de inlogpagina, aan te passen in Beheer > Inlogpagina.

create table if not exists site_content (
  key        text primary key check (key in ('login_title', 'login_tagline', 'login_points', 'login_pill', 'login_photo')),
  value      text not null default '' check (length(value) <= 2000),
  updated_at timestamptz not null default now()
);

insert into site_content (key, value) values
  ('login_title', 'Mastertrainer Academy'),
  ('login_tagline', 'Knowledge - Skills - Results'),
  ('login_points', E'Elearning\nCertification\nUpdates & Webinars'),
  ('login_pill', 'Be updated, prepared and certified.'),
  ('login_photo', '')
on conflict (key) do nothing;

alter table site_content enable row level security;
grant select on site_content to anon, authenticated;
grant insert, update on site_content to authenticated;
drop policy if exists read on site_content;
create policy read on site_content for select to anon, authenticated using (true);
drop policy if exists admin_write on site_content;
create policy admin_write on site_content for all to authenticated using (is_admin()) with check (is_admin());

-- Openbare bucket voor beelden die iedereen mag zien (zoals de foto op de inlogpagina)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('publiek', 'publiek', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists publiek_admin on storage.objects;
create policy publiek_admin on storage.objects for all to authenticated
  using (bucket_id = 'publiek' and public.is_admin())
  with check (bucket_id = 'publiek' and public.is_admin());

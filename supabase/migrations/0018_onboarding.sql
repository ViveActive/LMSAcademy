-- Onboarding: beheerder voegt leden toe, groepen melden zich aan via een eigen link,
-- en nieuwe leden kunnen hun eerste inloglink aanvragen.

alter table groups add column if not exists signup_code text;
alter table groups add column if not exists signup_open boolean not null default false;
create unique index if not exists groups_signup_code_idx on groups (signup_code) where signup_code is not null;

-- Lid opzoeken op e-mailadres, of aanmaken. Bestaande leden (ook uit The Huddle) worden hergebruikt.
create or replace function member_for_email(p_email text, p_first text, p_last text) returns text
language plpgsql security definer set search_path = public as $$
declare
  e text := lower(trim(coalesce(p_email, '')));
  id text;
begin
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 254 then
    raise exception 'Ongeldig e-mailadres' using errcode = '22023';
  end if;
  select huddle_id into id from members where lower(email) = e limit 1;
  if id is null then
    id := 'email:' || e;
    insert into members (huddle_id, email, first_name, last_name, created_at)
    values (id, e, nullif(trim(left(p_first, 100)), ''), nullif(trim(left(p_last, 100)), ''), now())
    on conflict (huddle_id) do nothing;
  else
    update members set first_name = coalesce(first_name, nullif(trim(left(p_first, 100)), '')),
                       last_name  = coalesce(last_name,  nullif(trim(left(p_last, 100)), ''))
     where huddle_id = id;
  end if;
  return id;
end $$;

-- Lid in een groep zetten (niets doen als het lidmaatschap al loopt). Geeft true als het nieuw is.
create or replace function join_group(p_member text, p_group text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from memberships where member_id = p_member and group_id = p_group
              and (until is null or until > now())) then
    return false;
  end if;
  insert into memberships (member_id, group_id, since) values (p_member, p_group, now());
  return true;
end $$;

-- Beheerder voegt iemand toe aan een toegangsniveau
create or replace function admin_add_member(p_group text, p_email text, p_first text, p_last text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Alleen voor beheerders' using errcode = '42501'; end if;
  if not exists (select 1 from groups where id = p_group) then raise exception 'Onbekende groep' using errcode = '22023'; end if;
  return join_group(member_for_email(p_email, p_first, p_last), p_group);
end $$;

-- Beheerder haalt iemand uit een toegangsniveau (lidmaatschap eindigt nu)
create or replace function admin_end_membership(p_group text, p_member text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Alleen voor beheerders' using errcode = '42501'; end if;
  update memberships set until = now()
   where group_id = p_group and member_id = p_member and (until is null or until > now());
end $$;

-- Aanmeldformulier: naam van de groep bij een open link
create or replace function signup_group_name(p_code text) returns text
language sql stable security definer set search_path = public as $$
  select name from groups where signup_code = p_code and signup_open and length(p_code) >= 8
$$;

-- Aanmeldformulier: iemand meldt zich aan via de link van een groep
create or replace function signup_join(p_code text, p_email text, p_first text, p_last text) returns boolean
language plpgsql security definer set search_path = public as $$
declare g text;
begin
  select id into g from groups where signup_code = p_code and signup_open and length(p_code) >= 8;
  if g is null then raise exception 'Deze aanmeldlink werkt niet (meer)' using errcode = '22023'; end if;
  if nullif(trim(coalesce(p_first, '')), '') is null then raise exception 'Vul je voornaam in' using errcode = '22023'; end if;
  perform join_group(member_for_email(p_email, p_first, p_last), g);
  return true;
end $$;

-- Inlogpagina: mag dit e-mailadres een (eerste) inloglink krijgen?
create or replace function may_request_login(p_email text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members m where lower(m.email) = lower(trim(coalesce(p_email, ''))) and m.deleted_at is null)
      or exists (select 1 from admins a where lower(a.email) = lower(trim(coalesce(p_email, ''))))
$$;

revoke execute on function member_for_email(text, text, text), join_group(text, text) from public, anon, authenticated;
revoke execute on function admin_add_member(text, text, text, text), admin_end_membership(text, text) from public, anon;
grant execute on function admin_add_member(text, text, text, text), admin_end_membership(text, text) to authenticated;
grant execute on function signup_group_name(text), signup_join(text, text, text, text), may_request_login(text) to anon, authenticated;

-- Toegangsperiode per toegangsniveau (groep).
-- access_days: toegang geldt zoveel dagen vanaf het moment dat het lid in de groep kwam.
-- access_from / access_until: toegang geldt alleen tussen deze datums (Nederlandse tijd, einddatum telt mee).
-- Leeg = geen beperking. Zijn er meerdere ingevuld, dan gelden ze allemaal.

alter table groups add column if not exists access_days  integer;
alter table groups add column if not exists access_from  date;
alter table groups add column if not exists access_until date;

alter table groups drop constraint if exists groups_access_days_check;
alter table groups add constraint groups_access_days_check check (access_days is null or access_days between 1 and 36500);
alter table groups drop constraint if exists groups_access_dates_check;
alter table groups add constraint groups_access_dates_check
  check (access_from is null or access_until is null or access_from <= access_until);

-- Is een lidmaatschap nu geldig, rekening houdend met de toegangsperiode van de groep?
create or replace function membership_active(p_group_id text, p_since timestamptz, p_until timestamptz)
returns boolean
language sql stable security definer set search_path = public as $$
  select (p_until is null or p_until > now())
     and coalesce((
       select (g.access_days is null or p_since + make_interval(days => g.access_days) > now())
          and (g.access_from is null or (now() at time zone 'Europe/Amsterdam')::date >= g.access_from)
          and (g.access_until is null or (now() at time zone 'Europe/Amsterdam')::date <= g.access_until)
         from groups g where g.id = p_group_id), true)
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
       and membership_active(ms.group_id, ms.since, ms.until)
  )
$$;

create or replace function can_access_channel(p_channel_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or exists (
    select 1
      from channel_groups cg
      join memberships ms on ms.group_id = cg.group_id
     where cg.channel_id = p_channel_id
       and ms.member_id = current_member_id()
       and membership_active(ms.group_id, ms.since, ms.until)
  )
$$;

revoke execute on function membership_active(text, timestamptz, timestamptz) from anon;

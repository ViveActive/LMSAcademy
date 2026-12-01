-- Kanaal als moodboard: foto's en video's in een raster, met een korte omschrijving.
alter table channels add column if not exists layout text not null default 'chat';
alter table channels drop constraint if exists channels_layout_check;
alter table channels add constraint channels_layout_check check (layout in ('chat', 'moodboard'));

-- In een moodboard hoort bij elk bericht een foto of video (upload of link), en de omschrijving blijft kort.
create or replace function check_moodboard_post() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select layout from channels where id = new.channel_id) = 'moodboard' then
    if not (coalesce(new.media_kind in ('afbeelding', 'video'), false) or new.video_url is not null) then
      raise exception 'Een moodboard-bericht heeft een foto of video nodig' using errcode = '23514';
    end if;
    if length(coalesce(new.body, '')) > 280 then
      raise exception 'De omschrijving is te lang (max. 280 tekens)' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
revoke execute on function check_moodboard_post() from public, anon;

drop trigger if exists posts_moodboard on posts;
create trigger posts_moodboard before insert on posts for each row execute function check_moodboard_post();

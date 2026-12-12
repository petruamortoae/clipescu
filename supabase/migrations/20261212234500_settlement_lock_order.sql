-- Locks the profiles by id, the same order as save_clipper_stats. Otherwise a simulator tick and
-- the midnight settlement could wait for each other. Nothing else changes.
create or replace function public.apply_settlements(p_rows jsonb, p_seen boolean default false)
returns int language sql set search_path = '' as $$
  with wanted as (
    select * from jsonb_to_recordset(p_rows) as r(
      clipper_id uuid, day date, base_points int, streak_length int, multiplier numeric,
      bonus_points int, campaign_id uuid)
  ), fresh as (
    insert into public.daily_settlements
      (clipper_id, day, base_points, streak_length, multiplier, bonus_points)
    select clipper_id, day, base_points, streak_length, multiplier, bonus_points from wanted
    on conflict do nothing
    returning *
  ), bonus as (
    select f.*, w.campaign_id,
      least(now(), (f.day + 1)::timestamp at time zone 'Europe/Bucharest' - interval '1 second') as at
    from fresh f join wanted w using (clipper_id, day)
    where f.bonus_points > 0
  ), points as (
    insert into public.point_events (clipper_id, campaign_id, kind, points, day, created_at)
    select clipper_id, campaign_id, 'streak_bonus', bonus_points, day, at from bonus
  ), events as (
    insert into public.clipper_events (clipper_id, kind, payload, seen, created_at)
    select clipper_id, 'points', jsonb_build_object('source', 'streak_bonus', 'points', bonus_points,
      'streak', streak_length, 'day', day, 'campaign_id', campaign_id), p_seen, at from bonus
  ), latest as (
    select distinct on (clipper_id) * from fresh order by clipper_id, day desc
  ), locked as materialized (
    select id from public.profiles where id in (select clipper_id from latest)
    order by id for no key update
  ), streak as (
    update public.profiles p set streak_days = l.streak_length,
      streak_last_day = case when l.streak_length > 0 then l.day else p.streak_last_day end
    from latest l join locked k on k.id = l.clipper_id
    where p.id = l.clipper_id and not exists (
      select 1 from public.daily_settlements s where s.clipper_id = l.clipper_id and s.day > l.day)
  )
  select count(*)::int from fresh;
$$;

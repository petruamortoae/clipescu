-- The total of a clipper in a campaign is the sum of the saved point events, counted here.
-- Two recounts at once (a simulator tick and the streak bonus) wait for each other, so the
-- later one cannot put back a total read before the other one's events.
create function public.save_clipper_stats(p_rows jsonb, p_levels jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  -- The sums below start after this lock, so they see what the previous owner committed.
  perform 1 from public.profiles
  where id in (select (r ->> 'clipper_id')::uuid from jsonb_array_elements(p_rows) r)
  order by id for no key update;

  insert into public.clipper_stats as s
    (clipper_id, campaign_id, display_name, points, verified_views, approved_clips, earnings_ron, superfan_score, streak_days, updated_at)
  select r.clipper_id, r.campaign_id, r.display_name,
    coalesce((select sum(e.points) from public.point_events e
      where e.clipper_id = r.clipper_id and e.campaign_id = r.campaign_id), 0),
    r.verified_views, r.approved_clips, r.earnings_ron, r.superfan_score, r.streak_days, now()
  from jsonb_to_recordset(p_rows) as r(
    clipper_id uuid, campaign_id uuid, display_name text, verified_views int, approved_clips int,
    earnings_ron numeric, superfan_score numeric, streak_days int)
  on conflict (clipper_id, campaign_id) do update set
    display_name = excluded.display_name, points = excluded.points, verified_views = excluded.verified_views,
    approved_clips = excluded.approved_clips, earnings_ron = excluded.earnings_ron,
    superfan_score = excluded.superfan_score, streak_days = excluded.streak_days, updated_at = excluded.updated_at
  where (s.display_name, s.points, s.verified_views, s.approved_clips, s.earnings_ron, s.superfan_score, s.streak_days)
    is distinct from (excluded.display_name, excluded.points, excluded.verified_views, excluded.approved_clips,
      excluded.earnings_ron, excluded.superfan_score, excluded.streak_days);

  -- The level and the streak are the same in all campaigns of a clipper.
  update public.clipper_stats s set level = t.level, streak_days = t.streak_days
  from (
    select own.clipper_id, max(r.streak_days) as streak_days, (
      select l.name from jsonb_to_recordset(p_levels) as l(name text, min int)
      where l.min <= greatest(own.points, 0) order by l.min desc limit 1) as level
    from (
      select clipper_id, sum(points) as points from public.clipper_stats
      where clipper_id in (select (x ->> 'clipper_id')::uuid from jsonb_array_elements(p_rows) x)
      group by clipper_id
    ) own
    join jsonb_to_recordset(p_rows) as r(clipper_id uuid, streak_days int) on r.clipper_id = own.clipper_id
    group by own.clipper_id, own.points
  ) t
  where s.clipper_id = t.clipper_id and (s.level, s.streak_days) is distinct from (t.level, t.streak_days);
end;
$$;
revoke execute on function public.save_clipper_stats(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.save_clipper_stats(jsonb, jsonb) to service_role;

-- "no key": does not stand in the way of the point events written for the same clips.
create or replace function public.award_view_points(p_submissions uuid[], p_due int[])
returns void language sql set search_path = '' as $$
  with reading as (
    select s.id, d.due, d.due - s.view_points_awarded as points
    from public.submissions s
    join unnest(p_submissions, p_due) as d(id, due) on d.id = s.id
    where s.status = 'posted' and d.due > s.view_points_awarded
    order by s.id
    for no key update of s
  ), moved as (
    update public.submissions s set view_points_awarded = r.due
    from reading r where s.id = r.id
    returning s.id, s.clipper_id, s.campaign_id, r.points
  )
  insert into public.point_events (clipper_id, campaign_id, submission_id, kind, points, day)
  select clipper_id, campaign_id, id, 'views', points, (now() at time zone 'Europe/Bucharest')::date
  from moved;
$$;

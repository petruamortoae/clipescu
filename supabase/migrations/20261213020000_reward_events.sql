-- Level-ups become saved events, like the trophies (shared PRD, section 25.4). `p_seen` is for
-- history that is written again, such as the demo data: nothing of it plays on the screen.
drop function public.save_clipper_stats(jsonb, jsonb);
create function public.save_clipper_stats(p_rows jsonb, p_levels jsonb, p_seen boolean default false)
returns void language plpgsql set search_path = '' as $$
declare
  v_before jsonb;
begin
  -- The sums below start after this lock, so they see what the previous owner committed.
  perform 1 from public.profiles
  where id in (select (r ->> 'clipper_id')::uuid from jsonb_array_elements(p_rows) r)
  order by id for no key update;

  select jsonb_object_agg(own.clipper_id, own.points) into v_before from (
    select clipper_id, sum(points) as points from public.clipper_stats
    where clipper_id in (select (r ->> 'clipper_id')::uuid from jsonb_array_elements(p_rows) r)
    group by clipper_id) own;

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

  -- A level is reached once, also when a penalty takes the points back under it.
  insert into public.clipper_events (clipper_id, kind, payload, seen)
  select own.clipper_id, 'level_up', jsonb_build_object('level', l.name), p_seen
  from (
    select clipper_id, sum(points) as points from public.clipper_stats
    where clipper_id in (select (r ->> 'clipper_id')::uuid from jsonb_array_elements(p_rows) r)
    group by clipper_id
  ) own
  cross join lateral (
    select x.name, x.min from jsonb_to_recordset(p_levels) as x(name text, min int)
    where x.min <= own.points order by x.min desc limit 1
  ) l
  where l.min > 0 and coalesce((v_before ->> own.clipper_id::text)::numeric, 0) < l.min
    and not exists (select 1 from public.clipper_events e
      where e.clipper_id = own.clipper_id and e.kind = 'level_up' and e.payload ->> 'level' = l.name);
end;
$$;
revoke execute on function public.save_clipper_stats(jsonb, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.save_clipper_stats(jsonb, jsonb, boolean) to service_role;

drop function public.save_achievements(jsonb);
create function public.save_achievements(p_rows jsonb, p_seen boolean default false)
returns table (clipper_id uuid, code text, tier int, previous_tier int)
language plpgsql set search_path = '' as $$
#variable_conflict use_column
declare
  v_id uuid;
  v_number int;
begin
  -- Same lock and same order as save_clipper_stats. What follows sees what the previous owner saved.
  perform 1 from public.profiles
  where id in (select (r ->> 'clipper_id')::uuid from jsonb_array_elements(p_rows) r)
  order by id for no key update;

  -- OG number: the first 100 clippers with an approved clip.
  for v_id in
    select p.id from public.profiles p
    where p.og_number is null and p.id in (
      select (r ->> 'clipper_id')::uuid from jsonb_array_elements(p_rows) r
      where r ->> 'code' = 'og-clipper' and (r ->> 'value')::numeric > 0)
    and not exists (select 1 from public.clipper_achievements a
      where a.clipper_id = p.id and a.achievement_code = 'og-clipper')
    order by p.id
  loop
    perform pg_advisory_xact_lock(hashtext('clipescu:og_number'));
    select min(n) into v_number from generate_series(1, 100) n
    where not exists (select 1 from public.profiles p where p.og_number = n);
    exit when v_number is null;
    update public.profiles set og_number = v_number where id = v_id;
  end loop;

  return query
  with wanted as (
    select r.clipper_id, r.code, a.thresholds, r.value,
      case when r.code = 'og-clipper' then p.og_number is not null else r.eligible end as eligible
    from jsonb_to_recordset(p_rows) as r(clipper_id uuid, code text, value numeric, eligible boolean)
    join public.achievements a on a.code = r.code
    join public.profiles p on p.id = r.clipper_id
  ), merged as (
    select w.clipper_id, w.code, w.thresholds,
      greatest(w.value, coalesce(s.value, 0)) as value,
      w.eligible or coalesce(s.eligible, false) as eligible,
      coalesce(s.tier, -1) as old_tier, coalesce(s.tier_dates, '{}'::jsonb) as dates
    from wanted w left join public.clipper_achievements s
      on s.clipper_id = w.clipper_id and s.achievement_code = w.code
  ), ranked as (
    select m.*, greatest(m.old_tier, case when m.eligible
      then (select count(*)::int from unnest(m.thresholds) t where t <= m.value) - 1 else -1 end) as new_tier
    from merged m
  ), saved as (
    insert into public.clipper_achievements as s
      (clipper_id, achievement_code, eligible, value, tier, tier_dates, updated_at)
    select r.clipper_id, r.code, r.eligible, r.value, r.new_tier,
      coalesce((select jsonb_object_agg(g, now()) from generate_series(r.old_tier + 1, r.new_tier) g), '{}'::jsonb) || r.dates,
      now()
    from ranked r
    on conflict (clipper_id, achievement_code) do update set
      eligible = excluded.eligible, value = excluded.value, tier = excluded.tier,
      tier_dates = excluded.tier_dates, updated_at = excluded.updated_at
  ), announced as (
    insert into public.clipper_events (clipper_id, kind, payload, seen)
    select r.clipper_id, 'achievement',
      jsonb_build_object('code', r.code, 'tier', r.new_tier, 'previous_tier', r.old_tier), p_seen
    from ranked r where r.new_tier > r.old_tier
  )
  select r.clipper_id, r.code, r.new_tier, r.old_tier from ranked r where r.new_tier > r.old_tier;
end;
$$;
revoke execute on function public.save_achievements(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.save_achievements(jsonb, boolean) to service_role;

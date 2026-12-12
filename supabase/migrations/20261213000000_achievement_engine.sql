-- Trophy engine (shared PRD, section 26.1). The values come from lib/achievements, the rules that
-- must hold when two counts run at once are here: nothing goes down, a tier is announced once.
create function public.save_achievements(p_rows jsonb)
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
    insert into public.clipper_events (clipper_id, kind, payload)
    select r.clipper_id, 'achievement',
      jsonb_build_object('code', r.code, 'tier', r.new_tier, 'previous_tier', r.old_tier)
    from ranked r where r.new_tier > r.old_tier
  )
  select r.clipper_id, r.code, r.new_tier, r.old_tier from ranked r where r.new_tier > r.old_tier;
end;
$$;
revoke execute on function public.save_achievements(jsonb) from public, anon, authenticated;
grant execute on function public.save_achievements(jsonb) to service_role;

-- "Deținut de X% dintre clipperi", for each trophy and tier. Only totals leave the function,
-- which is why it may count the private profiles.
create function public.achievement_rarity()
returns table (code text, tier int, share numeric)
language sql stable security definer set search_path = '' as $$
  select a.code, t.tier,
    count(c.clipper_id)::numeric / greatest(1, (select count(*) from public.profiles where role = 'clipper'))
  from public.achievements a
  cross join generate_series(0, 5) as t(tier)
  left join public.clipper_achievements c on c.achievement_code = a.code and c.tier >= t.tier
  group by a.code, t.tier;
$$;
revoke execute on function public.achievement_rarity() from public;
grant execute on function public.achievement_rarity() to anon, authenticated, service_role;

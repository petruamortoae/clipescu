-- Finding 20, made atomic: the campaign budget is applied where the ledger is written.
-- lib/points/batch.ts reads the ledger and saves it in two steps, so two recounts of one campaign
-- at the same moment (a simulator tick and a join, or a cleared flag) could both hand out the same
-- lei. Here one recount per campaign runs at a time (a lock on the campaign row), and the budget
-- is shared out on what is saved at that moment.
--
-- The rule is lib/points/budget.ts; this repeats `shareBudget` step by step, in cents. Change the
-- two together. Each row of `p_rows` now also brings `earned_ron`, the earnings by the pay rules
-- before the budget, and `disputed_ron`, those of its clips that are flagged and not rejected.
-- A row without them is read as before: `earnings_ron` is what was earned, nothing is disputed.
--
-- Same signature, security and grants as 20261213020000_reward_events.sql. Everything after the
-- budget block is unchanged, except that the saved earnings are the shared ones.
create or replace function public.save_clipper_stats(p_rows jsonb, p_levels jsonb, p_seen boolean default false)
returns void language plpgsql set search_path = '' as $$
declare
  v_before jsonb;
  v_paid jsonb := '{}'::jsonb;
  v_over uuid[];
  v_campaign record;
  v_row record;
  v_key text;
  v_total numeric;
  v_held numeric;
  v_next numeric;
begin
  -- One writer per campaign, in the order of the ids, before any other lock: the lock is on the
  -- campaign row, so the budget cannot change under the sums either. Only single updates of a
  -- campaign take this lock elsewhere, so it cannot wait in a circle with the profile locks below.
  perform 1 from public.campaigns
  where id in (select (r ->> 'campaign_id')::uuid from jsonb_array_elements(p_rows) r)
  order by id for no key update;

  -- Campaigns saved above their budget: all their rows are scaled below, so all their clippers
  -- are locked too, in the same single order as the others.
  select coalesce(array_agg(c.id), '{}'::uuid[]) into v_over from public.campaigns c
  where c.id in (select (r ->> 'campaign_id')::uuid from jsonb_array_elements(p_rows) r)
    and (select coalesce(sum(round(s.earnings_ron * 100)), 0) from public.clipper_stats s
      where s.campaign_id = c.id) > round(greatest(c.budget_ron, 0) * 100);

  -- The sums below start after this lock, so they see what the previous owner committed.
  perform 1 from public.profiles
  where id in (select (r ->> 'clipper_id')::uuid from jsonb_array_elements(p_rows) r)
    or id in (select s.clipper_id from public.clipper_stats s where s.campaign_id = any(v_over))
  order by id for no key update;

  select jsonb_object_agg(own.clipper_id, own.points) into v_before from (
    select clipper_id, sum(points) as points from public.clipper_stats
    where clipper_id in (select (r ->> 'clipper_id')::uuid from jsonb_array_elements(p_rows) r)
    group by clipper_id) own;

  -- The budget, see lib/points/budget.ts. All amounts in this block are whole cents.
  for v_campaign in
    select c.id, round(greatest(c.budget_ron, 0) * 100) as budget from public.campaigns c
    where c.id in (select (r ->> 'campaign_id')::uuid from jsonb_array_elements(p_rows) r)
    order by c.id
  loop
    select coalesce(sum(round(s.earnings_ron * 100)), 0) into v_total
    from public.clipper_stats s where s.campaign_id = v_campaign.id;

    -- Rule 3: a ledger above the budget is scaled, every clipper keeps the same part, rounded down.
    if v_campaign.id = any(v_over) then
      update public.clipper_stats s
      set earnings_ron = round(div(round(s.earnings_ron * 100) * v_campaign.budget, v_total) / 100, 2)
      where s.campaign_id = v_campaign.id;
      select coalesce(sum(round(s.earnings_ron * 100)), 0) into v_total
      from public.clipper_stats s where s.campaign_id = v_campaign.id;
    end if;

    -- Rules 1 and 2, in the order of the rows: first come, first served for new earnings; what
    -- is held stays while a flagged clip covers the drop.
    for v_row in
      select e.r ->> 'clipper_id' as clipper_id,
        round(coalesce((e.r ->> 'earned_ron')::numeric, (e.r ->> 'earnings_ron')::numeric, 0) * 100) as raw,
        round(coalesce((e.r ->> 'disputed_ron')::numeric, 0) * 100) as disputed
      from jsonb_array_elements(p_rows) with ordinality as e(r, n)
      where (e.r ->> 'campaign_id')::uuid = v_campaign.id
      order by e.n
    loop
      v_key := v_row.clipper_id || ':' || v_campaign.id::text;
      v_held := coalesce((v_paid ->> v_key)::numeric, (
        select round(s.earnings_ron * 100) from public.clipper_stats s
        where s.clipper_id = v_row.clipper_id::uuid and s.campaign_id = v_campaign.id), 0);
      v_next := greatest(0, least(
        greatest(v_row.raw, least(v_held, v_row.raw + v_row.disputed)),
        v_campaign.budget - (v_total - v_held)));
      v_total := v_total + v_next - v_held;
      v_paid := v_paid || jsonb_build_object(v_key, v_next);
    end loop;
  end loop;

  insert into public.clipper_stats as s
    (clipper_id, campaign_id, display_name, points, verified_views, approved_clips, earnings_ron, superfan_score, streak_days, updated_at)
  select r.clipper_id, r.campaign_id, r.display_name,
    coalesce((select sum(e.points) from public.point_events e
      where e.clipper_id = r.clipper_id and e.campaign_id = r.campaign_id), 0),
    r.verified_views, r.approved_clips,
    round(coalesce((v_paid ->> (r.clipper_id::text || ':' || r.campaign_id::text))::numeric, 0) / 100, 2),
    r.superfan_score, r.streak_days, now()
  from jsonb_to_recordset(p_rows) as r(
    clipper_id uuid, campaign_id uuid, display_name text, verified_views int, approved_clips int,
    superfan_score numeric, streak_days int)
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

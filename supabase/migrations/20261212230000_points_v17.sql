-- Points rules v1.7 (shared PRD, section 27).

-- Section 27.5
alter table public.submissions add column view_points_awarded int not null default 0;
alter table public.point_events add column day date;      -- Bucharest calendar day of the event
alter table public.profiles
  add column streak_days int not null default 0,
  add column streak_last_day date;

create table public.daily_settlements (
  clipper_id uuid references public.profiles(id) on delete cascade,
  day date not null,
  base_points int not null,
  streak_length int not null,
  multiplier numeric not null,
  bonus_points int not null,
  created_at timestamptz default now(),
  primary key (clipper_id, day)
);

create index on public.point_events (day, kind);

-- What the old rules wrote. The removed bonuses go, the view points become the running total.
delete from public.point_events where kind in ('own_angle', 'impact_bonus', 'streak_3', 'streak_7');
update public.point_events set day = (created_at at time zone 'Europe/Bucharest')::date;
update public.submissions s set view_points_awarded = e.points
  from (select submission_id, sum(points)::int as points from public.point_events
        where kind = 'views' group by submission_id) e
  where e.submission_id = s.id;

-- A clipper reads own settlements. Only the service role writes.
revoke all on public.daily_settlements from anon, authenticated;
grant select on public.daily_settlements to authenticated;
grant all on public.daily_settlements to service_role;
alter table public.daily_settlements enable row level security;
create policy "group_admin reads all" on public.daily_settlements for select to authenticated
  using ((select public.auth_role()) = 'group_admin');
create policy "clipper reads own" on public.daily_settlements for select to authenticated
  using (clipper_id = (select auth.uid()));

-- The new columns are points. An account must not choose them in its own inserts.
drop policy "clipper submits" on public.submissions;
create policy "clipper submits" on public.submissions for insert to authenticated
  with check (
    clipper_id = (select auth.uid())
    and (select public.auth_role()) = 'clipper'
    and verdict is null and verdict_reason is null and not appealed
    and view_points_awarded = 0
    and (
      (status = 'uploaded' and not is_simulated and first_pass is null)
      or (
        status = 'posted' and is_simulated and storage_path is null
        and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
      )
    )
    and exists (
      select 1 from public.campaign_members m
      where m.campaign_id = submissions.campaign_id
        and m.clipper_id = (select auth.uid()) and m.status = 'accepted'
    )
  );
drop policy "own clipper profile insert" on public.profiles;
create policy "own clipper profile insert" on public.profiles for insert to authenticated
  with check (
    id = (select auth.uid()) and role = 'clipper' and company_id is null and og_number is null
    and streak_days = 0 and streak_last_day is null
  );

-- Section 27.2: adds what a reading is worth above what was already given. One statement,
-- with the row locked, so two readings at once cannot pay the same views twice.
create function public.award_view_points(p_submissions uuid[], p_due int[])
returns void language sql set search_path = '' as $$
  with reading as (
    select s.id, d.due, d.due - s.view_points_awarded as points
    from public.submissions s
    join unnest(p_submissions, p_due) as d(id, due) on d.id = s.id
    where s.status = 'posted' and d.due > s.view_points_awarded
    order by s.id
    for update of s
  ), moved as (
    update public.submissions s set view_points_awarded = r.due
    from reading r where s.id = r.id
    returning s.id, s.clipper_id, s.campaign_id, r.points
  )
  insert into public.point_events (clipper_id, campaign_id, submission_id, kind, points, day)
  select clipper_id, campaign_id, id, 'views', points, (now() at time zone 'Europe/Bucharest')::date
  from moved;
$$;

-- Section 27.3, step 1: view and first-pass points per clipper, day and campaign.
create function public.day_points(p_days date[] default null, p_clippers uuid[] default null)
returns table (day date, clipper_id uuid, campaign_id uuid, kind text, points int, last_at timestamptz)
language sql stable set search_path = '' as $$
  select e.day, e.clipper_id, e.campaign_id, e.kind, sum(e.points)::int, max(e.created_at)
  from public.point_events e
  where e.kind in ('views', 'first_pass')
    and (p_days is null or e.day = any(p_days))
    and (p_clippers is null or e.clipper_id = any(p_clippers))
  group by e.day, e.clipper_id, e.campaign_id, e.kind
  order by e.day desc, e.clipper_id, e.campaign_id, e.kind;
$$;

-- Section 27.3, step 4: the settlement row, its bonus and its event are written together.
-- A day that is already settled for a clipper is skipped. Returns how many rows are new.
create function public.apply_settlements(p_rows jsonb, p_seen boolean default false)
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
  ), streak as (
    update public.profiles p set streak_days = l.streak_length,
      streak_last_day = case when l.streak_length > 0 then l.day else p.streak_last_day end
    from latest l
    where p.id = l.clipper_id and not exists (
      select 1 from public.daily_settlements s where s.clipper_id = l.clipper_id and s.day > l.day)
  )
  select count(*)::int from fresh;
$$;

revoke execute on function public.award_view_points(uuid[], int[]), public.day_points(date[], uuid[]),
  public.apply_settlements(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.award_view_points(uuid[], int[]), public.day_points(date[], uuid[]),
  public.apply_settlements(jsonb, boolean) to service_role;

-- Not in the PRD, agreed on 13 December 2026: the limits and the checks live in server actions,
-- so the rows they guard are written by the service role only. The app is deployed first; this
-- file takes away only the rights the new code no longer uses.
-- Every policy is dropped "if exists" before it is created, so the file can be run again.

-- ---------------------------------------------------------------------------
-- Clippers and QR guests
-- ---------------------------------------------------------------------------
-- Uploads and guest posts: a direct insert skipped the daily limit and the one post per guest.
drop policy if exists "clipper submits" on public.submissions;
-- Collage requests: a direct insert skipped the 3 per day.
drop policy if exists "clipper requests prompt clip" on public.library_clips;
-- A direct insert skipped the level, the points and the stock.
drop policy if exists "clipper claims" on public.reward_claims;
-- Every job is a paid model call. The actions queue them after their own checks.
drop policy if exists "signed in users queue jobs" on public.jobs;

-- QR guests do not upload (the actions refuse them), so they do not need the storage either.
drop policy if exists "clipper uploads own submission files" on storage.objects;
create policy "clipper uploads own submission files" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'submissions'
    and (select public.auth_role()) = 'clipper'
    and not coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and (storage.foldername(name))[1] in (
      select m.campaign_id::text from public.campaign_members m
      where m.clipper_id = (select auth.uid()) and m.status = 'accepted')
  );

-- One claim per reward and clipper; a rejected one may be asked again. Rows are never deleted
-- here: if the old policy let doubles in, the index is skipped and the action alone guards it.
do $$
begin
  if exists (
    select 1 from public.reward_claims where status <> 'rejected'
    group by reward_id, clipper_id having count(*) > 1
  ) then
    raise notice 'reward_claims has double claims: unique index reward_claims_one_active not created';
  else
    create unique index if not exists reward_claims_one_active on public.reward_claims (reward_id, clipper_id)
      where status <> 'rejected';
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Display name: 2 to 40 characters after trim, no control characters
-- ---------------------------------------------------------------------------
-- The forms apply the same rule first (app/(auth)/display-name.ts) and must never be wider:
-- char_length counts characters, so they count code points, and [[:cntrl:]] is U+0000-001F and
-- U+007F-009F in a Postgres regex, which they refuse together with U+2028 and U+2029.
-- The only write a user has on profiles is the own insert, so the policy is enough for accounts.
drop policy if exists "own clipper profile insert" on public.profiles;
create policy "own clipper profile insert" on public.profiles for insert to authenticated
  with check (
    id = (select auth.uid()) and role = 'clipper' and company_id is null and og_number is null
    and streak_days = 0 and streak_last_day is null
    and avatar_url is null and bio is null and coalesce(cardinality(featured_achievements), 0) = 0
    and is_guest = coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
    and char_length(btrim(display_name)) between 2 and 40 and display_name !~ '[[:cntrl:]]'
  );

-- The check covers the service role too. NOT VALID skips the scan, but Postgres still tests an
-- old row on every later update, also one that leaves the name alone (the streak, the OG number).
-- So with an old name that breaks the rule the check is not added: it would stop those updates.
do $$
begin
  if exists (
    select 1 from public.profiles
    where char_length(btrim(display_name)) not between 2 and 40 or display_name ~ '[[:cntrl:]]'
  ) then
    raise notice 'profiles has display names outside the rule: check profiles_display_name_check not added';
  elsif not exists (
    select 1 from pg_constraint
    where conname = 'profiles_display_name_check' and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles add constraint profiles_display_name_check
      check (char_length(btrim(display_name)) between 2 and 40 and display_name !~ '[[:cntrl:]]') not valid;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Companies: read their own rows, write only what the app writes as the user
-- ---------------------------------------------------------------------------
-- Decisions on clips and members go through actions that check the campaign, then the service
-- role. Nothing in the app writes rewards, results or missions as a company.
do $$
declare t text;
begin
  foreach t in array array['submissions','campaign_members','campaign_results','missions'] loop
    execute format('drop policy if exists "company own rows" on public.%I', t);
    execute format('drop policy if exists "company reads own" on public.%I', t);
    execute format(
      'create policy "company reads own" on public.%I for select to authenticated
         using (campaign_id in (select c.id from public.campaigns c where c.company_id = (select public.auth_company_id())))', t);
  end loop;
end $$;

drop policy if exists "company own rows" on public.rewards;
drop policy if exists "company reads own" on public.rewards;
create policy "company reads own" on public.rewards for select to authenticated
  using (company_id = (select public.auth_company_id()));

-- campaigns: created and edited (settings, launch), never deleted.
drop policy if exists "company own rows" on public.campaigns;
drop policy if exists "company reads own" on public.campaigns;
drop policy if exists "company creates own" on public.campaigns;
drop policy if exists "company updates own" on public.campaigns;
create policy "company reads own" on public.campaigns for select to authenticated
  using (company_id = (select public.auth_company_id()));
create policy "company creates own" on public.campaigns for insert to authenticated
  with check (company_id = (select public.auth_company_id()));
create policy "company updates own" on public.campaigns for update to authenticated
  using (company_id = (select public.auth_company_id()))
  with check (company_id = (select public.auth_company_id()));

-- source_videos: registered after the upload and reset on retry. The undo of a failed
-- registration is done by the service role.
drop policy if exists "company own rows" on public.source_videos;
drop policy if exists "company reads own" on public.source_videos;
drop policy if exists "company creates own" on public.source_videos;
drop policy if exists "company updates own" on public.source_videos;
create policy "company reads own" on public.source_videos for select to authenticated
  using (campaign_id in (select c.id from public.campaigns c where c.company_id = (select public.auth_company_id())));
create policy "company creates own" on public.source_videos for insert to authenticated
  with check (campaign_id in (select c.id from public.campaigns c where c.company_id = (select public.auth_company_id())));
create policy "company updates own" on public.source_videos for update to authenticated
  using (campaign_id in (select c.id from public.campaigns c where c.company_id = (select public.auth_company_id())))
  with check (campaign_id in (select c.id from public.campaigns c where c.company_id = (select public.auth_company_id())));

-- library_clips: approved and hidden. The worker creates them.
drop policy if exists "company own rows" on public.library_clips;
drop policy if exists "company reads own" on public.library_clips;
drop policy if exists "company updates own" on public.library_clips;
create policy "company reads own" on public.library_clips for select to authenticated
  using (campaign_id in (select c.id from public.campaigns c where c.company_id = (select public.auth_company_id())));
create policy "company updates own" on public.library_clips for update to authenticated
  using (campaign_id in (select c.id from public.campaigns c where c.company_id = (select public.auth_company_id())))
  with check (campaign_id in (select c.id from public.campaigns c where c.company_id = (select public.auth_company_id())));

-- jobs: a company saw the jobs of everybody. Now the ones of its own videos, clips and briefs,
-- found through the payload. The material page asks a server action whether the worker is busy,
-- so the running jobs of other companies stay hidden too.
drop policy if exists "company reads jobs" on public.jobs;
create policy "company reads jobs" on public.jobs for select to authenticated
  using (
    (select public.auth_role()) = 'company'
    and (
      payload ->> 'company_id' = (select public.auth_company_id())::text
      or payload ->> 'source_video_id' in (
        select s.id::text from public.source_videos s join public.campaigns c on c.id = s.campaign_id
        where c.company_id = (select public.auth_company_id()))
      or payload ->> 'library_clip_id' in (
        select l.id::text from public.library_clips l join public.campaigns c on c.id = l.campaign_id
        where c.company_id = (select public.auth_company_id()))
      or payload ->> 'submission_id' in (
        select s.id::text from public.submissions s join public.campaigns c on c.id = s.campaign_id
        where c.company_id = (select public.auth_company_id()))
    )
  );

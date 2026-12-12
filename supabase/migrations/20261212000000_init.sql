-- Clipescu: full schema (shared PRD sections 15, 23.1). Frozen after hour 1.
-- v1.1 and v1.2 additions are folded in as normal columns and tables.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.role_t as enum ('clipper','company','group_admin');
create type public.company_type_t as enum ('label','festival','creator_network','film');
create type public.campaign_status_t as enum ('draft','library_review','live','ended');
create type public.source_status_t as enum ('uploaded','transcribing','transcribed','clipping','ready','failed');
create type public.clip_origin_t as enum ('auto','prompt');
create type public.clip_status_t as enum ('pending','processing','ready','approved','hidden','failed');
create type public.job_type_t as enum ('transcribe','auto_clip','prompt_clip','review_submission','analyze_comments');
create type public.job_status_t as enum ('queued','running','done','failed');
create type public.submission_status_t as enum ('uploaded','reviewing','approved','rejected','human_review','posted');
create type public.platform_t as enum ('tiktok','instagram','youtube');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  type public.company_type_t not null,
  logo_url text,
  created_at timestamptz default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.role_t not null default 'clipper',
  display_name text not null,
  company_id uuid references public.companies(id),
  is_guest boolean not null default false,
  created_at timestamptz default now()
);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  code text unique not null,                       -- short code for QR, e.g. 'NOVA1'
  title text not null,
  artist_name text not null,
  artist_slug text not null default 'nova',
  track_title text,
  description text,
  cover_url text,
  status public.campaign_status_t not null default 'draft',
  rate_per_1k_ron numeric not null default 10,
  budget_ron numeric not null default 5000,
  min_views_threshold int not null default 3000,
  max_paid_views_per_clip int not null default 500000,
  daily_submission_cap int not null default 3,
  campaign_points int not null default 500,
  requires_approval boolean not null default false,
  result_label text not null default 'ascultari',  -- 'ascultari' | 'bilete' | 'vizionari trailer'
  rules jsonb not null default '{}',
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz default now()
);

create table public.campaign_members (
  campaign_id uuid references public.campaigns(id) on delete cascade,
  clipper_id uuid references public.profiles(id) on delete cascade,
  status text not null default 'accepted',         -- 'requested' | 'accepted' | 'rejected'
  note text,
  joined_at timestamptz default now(),
  decided_at timestamptz,
  primary key (campaign_id, clipper_id)
);

create table public.source_videos (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  storage_path text not null,
  duration_s numeric,
  status public.source_status_t not null default 'uploaded',
  transcript jsonb,                                -- {segments:[{start,end,text}], words:[{start,end,word}]}
  created_at timestamptz default now(),
  unique (campaign_id, id)                         -- target of the library_clips key below
);

create table public.library_clips (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  source_video_id uuid not null,
  origin public.clip_origin_t not null default 'auto',
  requested_by uuid references public.profiles(id),
  prompt text,
  start_s numeric,
  end_s numeric,
  title text,
  hook_text text,
  pick_reason text,
  moment_type text,                                -- funny | emotional | quote | performance | behind_scenes | story
  hook_type text,                                  -- question | bold_claim | cold_open | text_teaser | reaction
  path_captioned text,
  path_clean text,
  thumbnail_path text,
  status public.clip_status_t not null default 'pending',
  created_at timestamptz default now(),
  -- A clip can only come from a source video of its own campaign.
  constraint library_clips_source_video_id_fkey foreign key (campaign_id, source_video_id)
    references public.source_videos (campaign_id, id) on delete cascade
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  type public.job_type_t not null,
  payload jsonb not null default '{}',
  status public.job_status_t not null default 'queued',
  error text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz default now()
);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  clipper_id uuid not null references public.profiles(id) on delete cascade,
  library_clip_id uuid references public.library_clips(id),
  storage_path text,                               -- null for guest demo posts
  caption text,
  platform public.platform_t not null default 'tiktok',
  post_url text,
  status public.submission_status_t not null default 'uploaded',
  verdict jsonb,                                   -- [{rule, pass, detail}]
  verdict_reason text,
  first_pass boolean,                              -- approved without rejection before
  appealed boolean not null default false,
  is_simulated boolean not null default false,
  moment_type text,
  hook_type text,
  length_s numeric,
  posted_hour int,
  posted_at timestamptz,
  created_at timestamptz default now()
);

create table public.submission_metrics (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  captured_at timestamptz default now(),
  views int not null default 0,
  likes int not null default 0,
  comments int not null default 0,
  shares int not null default 0,
  saves int not null default 0,
  avg_watch_s numeric,
  completion_rate numeric,
  skip_rate numeric,
  sends int not null default 0,
  profile_visits int not null default 0,
  follows int not null default 0,
  sound_clicks int not null default 0,
  is_simulated boolean not null default true
);

create table public.submission_audience (
  submission_id uuid primary key references public.submissions(id) on delete cascade,
  age jsonb,                                       -- {"13-17":0.22,"18-24":0.48,"25-34":0.21,"35+":0.09}
  gender jsonb,                                    -- {"f":0.68,"m":0.32}
  cities jsonb,                                    -- [{"name":"Bucuresti","share":0.31}, ...] top 5
  traffic jsonb,                                   -- {"for_you":0.82,"following":0.07,"search":0.05,"profile":0.04,"other":0.02}
  retention jsonb,                                 -- [100,71,58,...] percent still watching at each second
  created_at timestamptz default now()
);

create table public.comment_samples (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions(id) on delete cascade,
  platform public.platform_t not null,
  body text not null,
  sentiment text,
  mentions_artist boolean,
  quotes_lyrics boolean,
  created_at timestamptz default now()
);

create table public.campaign_results (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  day date not null,
  value int not null,                              -- streams, tickets or trailer views
  is_baseline boolean not null default false,
  unique (campaign_id, day)
);

create table public.scores (
  submission_id uuid primary key references public.submissions(id) on delete cascade,
  impact numeric,
  reaction numeric,
  consistency numeric,
  total numeric,
  est_result int,
  computed_at timestamptz default now()
);

create table public.point_events (
  id uuid primary key default gen_random_uuid(),
  clipper_id uuid not null references public.profiles(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete cascade,
  submission_id uuid references public.submissions(id) on delete cascade,
  kind text not null,
  points int not null,
  created_at timestamptz default now()
);

create table public.clipper_stats (
  clipper_id uuid references public.profiles(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete cascade,
  display_name text not null,
  points int not null default 0,
  verified_views int not null default 0,
  approved_clips int not null default 0,
  earnings_ron numeric not null default 0,
  superfan_score numeric not null default 0,
  level text not null default 'Bronz',
  streak_days int not null default 0,
  updated_at timestamptz default now(),
  primary key (clipper_id, campaign_id)
);

create table public.missions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references public.campaigns(id) on delete cascade,
  code text not null,
  title text not null,
  description text,
  target int not null default 1,
  reward_points int not null default 0
);

create table public.mission_progress (
  mission_id uuid references public.missions(id) on delete cascade,
  clipper_id uuid references public.profiles(id) on delete cascade,
  progress int not null default 0,
  completed_at timestamptz,
  primary key (mission_id, clipper_id)
);

create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id),
  title text not null,
  description text,
  image_url text,
  min_level text not null default 'Bronz',
  cost_points int not null default 0,
  stock int not null default 10
);

create table public.reward_claims (
  id uuid primary key default gen_random_uuid(),
  reward_id uuid references public.rewards(id),
  clipper_id uuid references public.profiles(id),
  status text not null default 'requested',
  created_at timestamptz default now()
);

create table public.artist_insights (
  artist_slug text primary key,
  company_id uuid references public.companies(id),
  summary jsonb not null,
  generated_at timestamptz default now()
);

create table public.achievements (
  code text primary key,
  title text not null,
  description text not null,
  icon text not null,                              -- lucide-react icon name
  sort int not null default 0
);

create table public.clipper_achievements (
  clipper_id uuid references public.profiles(id) on delete cascade,
  achievement_code text references public.achievements(code),
  campaign_id uuid references public.campaigns(id),
  unlocked_at timestamptz default now(),
  primary key (clipper_id, achievement_code)
);

-- ---------------------------------------------------------------------------
-- Indexes for the hot paths (worker poll, leaderboard, simulator tick, RLS)
-- ---------------------------------------------------------------------------
create index on public.campaigns (company_id);
create index on public.campaign_members (clipper_id);
create index on public.source_videos (campaign_id);
create index on public.library_clips (campaign_id, status);
create index on public.library_clips (requested_by);
create index on public.jobs (status, created_at);
create index on public.submissions (campaign_id, status);
create index on public.submissions (clipper_id, created_at);
create index on public.submission_metrics (submission_id, captured_at desc);
create index on public.comment_samples (submission_id);
create index on public.point_events (clipper_id, campaign_id);
create index on public.point_events (submission_id);
create index on public.clipper_stats (campaign_id, points desc);

-- ---------------------------------------------------------------------------
-- Helper functions used in policies
-- security definer: they read profiles without going through its policies,
-- which would recurse.
-- ---------------------------------------------------------------------------
create function public.auth_role() returns public.role_t
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = (select auth.uid()) $$;

create function public.auth_company_id() returns uuid
language sql stable security definer set search_path = ''
as $$ select company_id from public.profiles where id = (select auth.uid()) $$;

-- ---------------------------------------------------------------------------
-- Grants. Newer Supabase projects do not expose new tables to the Data API by
-- default, so they are explicit. RLS below decides which rows are visible.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant execute on function public.auth_role(), public.auth_company_id() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security: enabled on every table
-- ---------------------------------------------------------------------------
alter table public.companies            enable row level security;
alter table public.profiles             enable row level security;
alter table public.campaigns            enable row level security;
alter table public.campaign_members     enable row level security;
alter table public.source_videos        enable row level security;
alter table public.library_clips        enable row level security;
alter table public.jobs                 enable row level security;
alter table public.submissions          enable row level security;
alter table public.submission_metrics   enable row level security;
alter table public.submission_audience  enable row level security;
alter table public.comment_samples      enable row level security;
alter table public.campaign_results     enable row level security;
alter table public.scores               enable row level security;
alter table public.point_events         enable row level security;
alter table public.clipper_stats        enable row level security;
alter table public.missions             enable row level security;
alter table public.mission_progress     enable row level security;
alter table public.rewards              enable row level security;
alter table public.reward_claims        enable row level security;
alter table public.artist_insights      enable row level security;
alter table public.achievements         enable row level security;
alter table public.clipper_achievements enable row level security;

-- group_admin: full access everywhere
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format(
      'create policy "group_admin full access" on public.%I for all to authenticated
         using ((select public.auth_role()) = ''group_admin'')
         with check ((select public.auth_role()) = ''group_admin'')', t);
  end loop;
end $$;

-- Public read, including logged out visitors
create policy "public read" on public.companies            for select to anon, authenticated using (true);
create policy "public read" on public.campaigns            for select to anon, authenticated using (status in ('live','ended'));
create policy "public read" on public.library_clips        for select to anon, authenticated using (status = 'approved');
create policy "public read" on public.clipper_stats        for select to anon, authenticated using (true);
create policy "public read" on public.missions             for select to anon, authenticated using (true);
create policy "public read" on public.rewards              for select to anon, authenticated using (true);
create policy "public read" on public.achievements         for select to anon, authenticated using (true);
create policy "public read" on public.clipper_achievements for select to anon, authenticated using (true);

-- profiles: own row. Self-insert can only create a plain clipper, never a
-- company or group_admin. There is no update policy on purpose: role lives here.
create policy "own profile read" on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "own clipper profile insert" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and role = 'clipper' and company_id is null);

-- campaign_members: clipper reads own rows and joins. Campaigns with
-- requires_approval only accept status 'requested' from the clipper (23.4).
create policy "clipper reads own" on public.campaign_members for select to authenticated
  using (clipper_id = (select auth.uid()));
create policy "clipper joins or applies" on public.campaign_members for insert to authenticated
  with check (
    clipper_id = (select auth.uid())
    and (select public.auth_role()) = 'clipper'
    and decided_at is null
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_id and c.status = 'live'
        and campaign_members.status = case when c.requires_approval then 'requested' else 'accepted' end
    )
  );

-- library_clips: clipper sees own requests in any status and inserts prompt requests
create policy "clipper reads own requests" on public.library_clips for select to authenticated
  using (requested_by = (select auth.uid()));
create policy "clipper requests prompt clip" on public.library_clips for insert to authenticated
  with check (
    origin = 'prompt' and status = 'pending'
    and requested_by = (select auth.uid())
    and (select public.auth_role()) = 'clipper'
    and exists (
      select 1 from public.campaign_members m
      where m.campaign_id = library_clips.campaign_id
        and m.clipper_id = (select auth.uid()) and m.status = 'accepted'
    )
  );

-- submissions: clipper reads own rows and inserts either a file for review or a
-- simulated guest post. Verdict fields and later changes go through the service role.
create policy "clipper reads own" on public.submissions for select to authenticated
  using (clipper_id = (select auth.uid()));
create policy "clipper submits" on public.submissions for insert to authenticated
  with check (
    clipper_id = (select auth.uid())
    and (select public.auth_role()) = 'clipper'
    and verdict is null and verdict_reason is null and not appealed
    and (
      (status = 'uploaded' and not is_simulated and first_pass is null)
      or (status = 'posted' and is_simulated and storage_path is null)
    )
    and exists (
      select 1 from public.campaign_members m
      where m.campaign_id = submissions.campaign_id
        and m.clipper_id = (select auth.uid()) and m.status = 'accepted'
    )
  );

-- Other clipper-owned rows
create policy "clipper reads own" on public.mission_progress for select to authenticated
  using (clipper_id = (select auth.uid()));
create policy "clipper inserts own" on public.mission_progress for insert to authenticated
  with check (clipper_id = (select auth.uid()) and (select public.auth_role()) = 'clipper');
create policy "clipper reads own" on public.reward_claims for select to authenticated
  using (clipper_id = (select auth.uid()));
create policy "clipper claims" on public.reward_claims for insert to authenticated
  with check (clipper_id = (select auth.uid()) and (select public.auth_role()) = 'clipper' and status = 'requested');
-- point_events are read-only for clippers: points are written by the service role
create policy "clipper reads own" on public.point_events for select to authenticated
  using (clipper_id = (select auth.uid()));

-- jobs: clippers queue only their own two job types, companies any; only company
-- and group_admin can read
create policy "signed in users queue jobs" on public.jobs for insert to authenticated
  with check (
    status = 'queued'
    and (type in ('prompt_clip','review_submission') or (select public.auth_role()) = 'company')
  );
create policy "company reads jobs" on public.jobs for select to authenticated
  using ((select public.auth_role()) = 'company');

-- Company users: full access to rows of their own company
create policy "company own rows" on public.campaigns for all to authenticated
  using (company_id = (select public.auth_company_id()))
  with check (company_id = (select public.auth_company_id()));
create policy "company own rows" on public.rewards for all to authenticated
  using (company_id = (select public.auth_company_id()))
  with check (company_id = (select public.auth_company_id()));

do $$
declare t text;
begin
  foreach t in array array['campaign_members','source_videos','library_clips','submissions','campaign_results','missions'] loop
    execute format(
      'create policy "company own rows" on public.%I for all to authenticated
         using (campaign_id in (select c.id from public.campaigns c where c.company_id = (select public.auth_company_id())))
         with check (campaign_id in (select c.id from public.campaigns c where c.company_id = (select public.auth_company_id())))', t);
  end loop;

  -- Read only: these are written by the service role
  foreach t in array array['submission_metrics','submission_audience','comment_samples','scores'] loop
    execute format(
      'create policy "company reads own" on public.%I for select to authenticated
         using (submission_id in (
           select s.id from public.submissions s join public.campaigns c on c.id = s.campaign_id
           where c.company_id = (select public.auth_company_id())))', t);
  end loop;
end $$;

create policy "company reads own" on public.point_events for select to authenticated
  using (campaign_id in (select c.id from public.campaigns c where c.company_id = (select public.auth_company_id())));
create policy "company reads own" on public.artist_insights for select to authenticated
  using (company_id = (select public.auth_company_id()));

-- Clippers read the numbers of their own submissions
create policy "clipper reads own" on public.submission_metrics for select to authenticated
  using (submission_id in (select s.id from public.submissions s where s.clipper_id = (select auth.uid())));
create policy "clipper reads own" on public.scores for select to authenticated
  using (submission_id in (select s.id from public.submissions s where s.clipper_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table
  public.clipper_stats, public.library_clips, public.submissions, public.jobs,
  public.clipper_achievements, public.campaign_members;

-- ---------------------------------------------------------------------------
-- Storage. Path conventions (the policies depend on them):
--   sources      {campaign_id}/{file}
--   submissions  {campaign_id}/{clipper_id}/{file}
--   covers       {company_id}/{file}
--   clips        written by the worker with the service role
-- Public buckets are served by public URL, which needs no select policy.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('sources',     'sources',     false, 524288000, array['video/mp4','video/quicktime']),
  ('clips',       'clips',       true,  null,      null),
  ('submissions', 'submissions', false, 104857600, array['video/mp4','video/quicktime']),
  ('covers',      'covers',      true,  null,      array['image/png','image/jpeg','image/webp']);

create policy "group_admin all files" on storage.objects for all to authenticated
  using (bucket_id in ('sources','clips','submissions','covers') and (select public.auth_role()) = 'group_admin')
  with check (bucket_id in ('sources','clips','submissions','covers') and (select public.auth_role()) = 'group_admin');

create policy "company own sources" on storage.objects for all to authenticated
  using (bucket_id = 'sources' and (storage.foldername(name))[1] in (
    select c.id::text from public.campaigns c where c.company_id = (select public.auth_company_id())))
  with check (bucket_id = 'sources' and (storage.foldername(name))[1] in (
    select c.id::text from public.campaigns c where c.company_id = (select public.auth_company_id())));

create policy "company own covers" on storage.objects for all to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = (select public.auth_company_id())::text)
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = (select public.auth_company_id())::text);

create policy "company reads submission files" on storage.objects for select to authenticated
  using (bucket_id = 'submissions' and (storage.foldername(name))[1] in (
    select c.id::text from public.campaigns c where c.company_id = (select public.auth_company_id())));

create policy "clipper reads own submission files" on storage.objects for select to authenticated
  using (bucket_id = 'submissions' and (storage.foldername(name))[2] = (select auth.uid())::text);
create policy "clipper uploads own submission files" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'submissions'
    and (select public.auth_role()) = 'clipper'
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and (storage.foldername(name))[1] in (
      select m.campaign_id::text from public.campaign_members m
      where m.clipper_id = (select auth.uid()) and m.status = 'accepted')
  );

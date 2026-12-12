-- Achievements v1.6: 14 trophies with six tiers (shared PRD, section 26.1).
-- Both tables hold only seed data, so they are dropped and recreated.

drop table if exists public.clipper_achievements;
drop table if exists public.achievements;

create table public.achievements (
  code text primary key,                 -- e.g. 'primul-cut'
  category text not null,                -- 'creativitate' | 'competitie' | 'public' | 'loialitate' | 'speciale'
  title text not null,
  indicator text not null,               -- the Romanian sentence from the catalogue
  metric text not null,
  thresholds int[] not null,             -- six values, Comun to Exclusiv
  has_entry_condition boolean not null default false,
  entry_text text,
  symbol text,
  sort int not null default 0
);

create table public.clipper_achievements (
  clipper_id uuid references public.profiles(id) on delete cascade,
  achievement_code text references public.achievements(code),
  eligible boolean not null default true,   -- false until a special trophy's entry condition is met
  value numeric not null default 0,
  tier int not null default -1,             -- -1 none, 0 Comun ... 5 Exclusiv
  tier_dates jsonb not null default '{}',   -- {"0":"2026-12-12T10:00:00Z", ...}
  updated_at timestamptz default now(),
  primary key (clipper_id, achievement_code)
);

alter table public.clipper_stats add column final_rank int;
alter table public.profiles add column og_number int;      -- 1 to 100, set at the first approved clip

-- The drop also removed the grants, the policies and the realtime entry.
-- Everybody reads, only the service role writes.
revoke all on public.achievements, public.clipper_achievements from anon, authenticated;
grant select on public.achievements, public.clipper_achievements to anon, authenticated;
grant all on public.achievements, public.clipper_achievements to service_role;

alter table public.achievements         enable row level security;
alter table public.clipper_achievements enable row level security;

create policy "public read" on public.achievements         for select to anon, authenticated using (true);
create policy "public read" on public.clipper_achievements for select to anon, authenticated using (true);

alter publication supabase_realtime add table public.clipper_achievements;

-- A new account must not choose its own OG number.
drop policy "own clipper profile insert" on public.profiles;
create policy "own clipper profile insert" on public.profiles for insert to authenticated
  with check (
    id = (select auth.uid()) and role = 'clipper' and company_id is null and og_number is null
  );

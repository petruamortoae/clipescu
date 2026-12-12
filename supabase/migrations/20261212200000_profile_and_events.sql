-- Profile fields and clipper events (shared PRD, the parts of section 25.1 kept by 26.1).

alter table public.profiles
  add column avatar_url text,
  add column bio text,
  add column featured_achievements text[] not null default '{}';   -- up to 3 codes shown in the profile header

create table public.clipper_events (
  id uuid primary key default gen_random_uuid(),
  clipper_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null,          -- 'achievement' | 'level_up' | 'points' | 'mission' | 'rank_up' | 'accepted' | 'verdict' | 'streak'
  payload jsonb not null default '{}',
  seen boolean not null default false,
  created_at timestamptz default now()
);
create index on public.clipper_events (clipper_id, created_at desc);

-- A clipper reads own events and changes only `seen`. Rows are written by the service role.
revoke all on public.clipper_events from anon, authenticated;
grant select on public.clipper_events to authenticated;
grant update (seen) on public.clipper_events to authenticated;
grant all on public.clipper_events to service_role;

alter table public.clipper_events enable row level security;

create policy "group_admin reads all" on public.clipper_events for select to authenticated
  using ((select public.auth_role()) = 'group_admin');
create policy "clipper reads own" on public.clipper_events for select to authenticated
  using (clipper_id = (select auth.uid()));
create policy "clipper marks own as seen" on public.clipper_events for update to authenticated
  using (clipper_id = (select auth.uid()))
  with check (clipper_id = (select auth.uid()));

alter publication supabase_realtime add table public.clipper_events;

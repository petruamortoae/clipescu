-- Fan map and top fans (shared PRD, section 24.3).

alter table public.comment_samples
  add column author_handle text,                   -- public on every platform
  add column comment_likes int not null default 0;

create table public.fan_invites (
  id uuid primary key default gen_random_uuid(),
  artist_slug text not null,
  platform public.platform_t not null,
  handle text not null,
  campaign_id uuid references public.campaigns(id),
  invited_by uuid references public.profiles(id),
  created_at timestamptz default now(),
  unique (artist_slug, platform, handle)
);

-- Read only for signed-in users: invites are written by a server action with the
-- service role, after it checks the role.
grant select on public.fan_invites to authenticated;
grant all on public.fan_invites to service_role;

alter table public.fan_invites enable row level security;

create policy "group_admin reads all" on public.fan_invites for select to authenticated
  using ((select public.auth_role()) = 'group_admin');
create policy "company reads own" on public.fan_invites for select to authenticated
  using (campaign_id in (
    select c.id from public.campaigns c where c.company_id = (select public.auth_company_id())));

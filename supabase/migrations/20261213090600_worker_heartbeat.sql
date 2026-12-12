-- Feature 06: a sign of life for the worker, so the app can say honestly that the processing
-- is paused while the worker machine is off. One row; the worker touches it every 25 seconds.
-- Only the service role reads and writes the table. Signed-in users get one yes or no
-- through worker_alive() and never the row itself.
create table public.worker_heartbeat (
  -- Always true: the table can hold one row only.
  id boolean primary key default true check (id),
  seen_at timestamptz not null default now()
);

-- The time is the clock of the database, never the clock of the worker's laptop.
create function public.worker_heartbeat_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.seen_at := now();
  return new;
end $$;

create trigger worker_heartbeat_stamp before insert or update on public.worker_heartbeat
for each row execute function public.worker_heartbeat_stamp();

-- RLS on and no policy at all: only the service role, which skips RLS, touches the table.
alter table public.worker_heartbeat enable row level security;

revoke all on public.worker_heartbeat from public, anon, authenticated;
grant all on public.worker_heartbeat to service_role;

-- Is the worker on? Written and judged by the same clock, the one of the database, so a
-- wrong clock on the app server or on the worker's laptop changes nothing.
-- true: a beat in the last 90 seconds (the worker writes every 25, so two lost beats pass).
-- false: the last beat is older. null: no beat was ever written, so it cannot be known
-- (the worker may still run its old code); the app must not call that a pause.
create function public.worker_alive() returns boolean
language sql stable security definer set search_path = ''
as $$
  select (
    select h.seen_at > now() - interval '90 seconds'
    from public.worker_heartbeat h
    limit 1
  )
$$;

revoke execute on function public.worker_alive() from public, anon;
grant execute on function public.worker_alive() to authenticated, service_role;

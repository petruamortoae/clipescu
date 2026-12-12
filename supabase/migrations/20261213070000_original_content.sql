-- UGC: a company may also accept original videos made by clippers with the track,
-- next to clips cut from the campaign's material.
alter table public.campaigns add column allows_original boolean not null default false;
alter table public.submissions add column is_original boolean not null default false;

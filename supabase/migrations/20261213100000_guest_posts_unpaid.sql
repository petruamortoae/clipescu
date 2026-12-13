-- Not in the PRD, agreed on 13 December 2026: a QR guest plays for points and the ranking only.
-- The post behind "Am postat" is simulated and reaches no audience, so it earns no lei, also
-- after the guest makes an account. Lei start with clips uploaded and reviewed like any clipper.
-- Submissions are written by the service role only (20261213060000), so the mark cannot be
-- set or cleared by the account itself.
alter table public.submissions add column if not exists guest_post boolean not null default false;

-- Guest posts saved before this file. Guests cannot upload, so every post of theirs is one.
update public.submissions s set guest_post = true
where not s.guest_post and s.status = 'posted' and s.is_simulated and s.storage_path is null
  and exists (select 1 from public.profiles p where p.id = s.clipper_id and p.is_guest);

-- What those posts had earned. The next recount gives the freed budget to the clippers.
update public.clipper_stats c set earnings_ron = 0
where c.earnings_ron <> 0
  and exists (select 1 from public.profiles p where p.id = c.clipper_id and p.is_guest);

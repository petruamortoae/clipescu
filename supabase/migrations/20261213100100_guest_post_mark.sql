-- The mark of a QR guest post (20261213100000) must not depend on which build of the app wrote
-- the row: an older build still running during a deploy does not send `guest_post`.
-- A guest cannot upload, so a post of an account that is a guest at that moment is always one.
create or replace function public.mark_guest_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not new.guest_post and exists (select 1 from public.profiles p where p.id = new.clipper_id and p.is_guest) then
    new.guest_post := true;
  end if;
  return new;
end $$;
revoke all on function public.mark_guest_post() from public, anon, authenticated;

drop trigger if exists mark_guest_post on public.submissions;
create trigger mark_guest_post before insert on public.submissions
  for each row execute function public.mark_guest_post();

-- Once more, for rows written between the first file and this one.
update public.submissions s set guest_post = true
where not s.guest_post and s.status = 'posted' and s.is_simulated and s.storage_path is null
  and exists (select 1 from public.profiles p where p.id = s.clipper_id and p.is_guest);
update public.clipper_stats c set earnings_ron = 0
where c.earnings_ron <> 0
  and exists (select 1 from public.profiles p where p.id = c.clipper_id and p.is_guest);

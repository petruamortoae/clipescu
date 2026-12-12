-- Not in the PRD, agreed on 12 December 2026: a clipper cannot skip the AI review
-- or complete missions by writing to the database directly.

-- A post without a review is only for the QR guests. The claim comes from the login
-- token: profiles.is_guest is written by the account itself, so it proves nothing.
drop policy "clipper submits" on public.submissions;
create policy "clipper submits" on public.submissions for insert to authenticated
  with check (
    clipper_id = (select auth.uid())
    and (select public.auth_role()) = 'clipper'
    and verdict is null and verdict_reason is null and not appealed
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

-- Progress is written by lib/missions with the service role.
drop policy "clipper inserts own" on public.mission_progress;

-- A clip with views that look bought keeps its payment on hold until somebody from the company
-- checks it (shared PRD, section 16). This is the time of that decision.
alter table public.submissions add column flag_cleared_at timestamptz;

-- The dates decide trophies (the launch period, the first campaign, the months of activity),
-- and a clipper must not clear an own clip. Both come from the database in own inserts.
drop policy "clipper joins or applies" on public.campaign_members;
create policy "clipper joins or applies" on public.campaign_members for insert to authenticated
  with check (
    clipper_id = (select auth.uid())
    and (select public.auth_role()) = 'clipper'
    and decided_at is null and joined_at = now()
    and exists (
      select 1 from public.campaigns c
      where c.id = campaign_id and c.status = 'live'
        and campaign_members.status = case when c.requires_approval then 'requested' else 'accepted' end
    )
  );

drop policy "clipper submits" on public.submissions;
create policy "clipper submits" on public.submissions for insert to authenticated
  with check (
    clipper_id = (select auth.uid())
    and (select public.auth_role()) = 'clipper'
    and verdict is null and verdict_reason is null and not appealed
    and view_points_awarded = 0
    and created_at = now() and flag_cleared_at is null
    and (
      (status = 'uploaded' and not is_simulated and first_pass is null and posted_at is null)
      or (
        status = 'posted' and is_simulated and storage_path is null
        -- The clock of the app server can be a little off.
        and posted_at between now() - interval '10 minutes' and now() + interval '10 minutes'
        and coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
      )
    )
    and exists (
      select 1 from public.campaign_members m
      where m.campaign_id = submissions.campaign_id
        and m.clipper_id = (select auth.uid()) and m.status = 'accepted'
    )
  );

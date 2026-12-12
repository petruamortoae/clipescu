-- A requested clip is a collage: several pieces of one source video, in order.
-- [[start, end], ...] in seconds. Null when the clip is the one piece from start_s to end_s.
-- For a collage, start_s is the start of the first piece and end_s the end of the last one.
alter table public.library_clips add column segments jsonb;

-- Only the worker cuts. A request comes without pieces.
drop policy "clipper requests prompt clip" on public.library_clips;
create policy "clipper requests prompt clip" on public.library_clips for insert to authenticated
  with check (
    origin = 'prompt' and status = 'pending' and segments is null
    and requested_by = (select auth.uid())
    and (select public.auth_role()) = 'clipper'
    and exists (
      select 1 from public.campaign_members m
      where m.campaign_id = library_clips.campaign_id
        and m.clipper_id = (select auth.uid()) and m.status = 'accepted'
    )
  );

-- "Ce merge la acest artist" on the clipper's campaign page.
-- artist_insights stays readable by its company only: no new policy on the table.
-- Clippers get one narrow door: the first 4 brief points (title and text) of the artist of
-- a live campaign, and only for a clipper who is an accepted member of that campaign.
-- A clipper of another campaign, a clipper who only asked to join, a company account and
-- an ended campaign all get no rows. The one-line summary, the comment themes (they quote
-- fan comments), company_id and generated_at never leave the table through it.
-- The brief is written from aggregated clip numbers only (lib/analytics/brief.ts): no
-- clipper names and no money go into it. The app filters the text once more
-- (lib/analytics/tips.ts).

create function public.campaign_tips(p_campaign uuid)
returns table (title text, body text)
language sql stable security definer set search_path = ''
as $$
  select b.item ->> 'title', b.item ->> 'text'
  from public.campaigns c
  join public.artist_insights i
    on i.artist_slug = c.artist_slug and i.company_id = c.company_id
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(i.summary -> 'bullets') = 'array' then i.summary -> 'bullets' else '[]'::jsonb end
  ) with ordinality as b(item, position)
  where c.id = p_campaign
    and c.status = 'live'
    and exists (
      select 1
      from public.campaign_members m
      where m.campaign_id = c.id
        and m.clipper_id = (select auth.uid())
        and m.status = 'accepted'
    )
    -- Same number as MAX_TIPS in lib/analytics/tips.ts. The fifth point ("avoid") stays inside.
    and b.position <= 4
    and jsonb_typeof(b.item -> 'title') = 'string'
    and jsonb_typeof(b.item -> 'text') = 'string'
  order by b.position
$$;

revoke execute on function public.campaign_tips(uuid) from public, anon;
grant execute on function public.campaign_tips(uuid) to authenticated, service_role;

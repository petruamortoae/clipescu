-- Section 25.3: the picture, the bio and the featured trophies are written by the server only,
-- which checks them. An account that creates its own profile row cannot fill them in, and it
-- cannot hide that it is a QR guest.
drop policy "own clipper profile insert" on public.profiles;
create policy "own clipper profile insert" on public.profiles for insert to authenticated
  with check (
    id = (select auth.uid()) and role = 'clipper' and company_id is null and og_number is null
    and streak_days = 0 and streak_last_day is null
    and avatar_url is null and bio is null and coalesce(cardinality(featured_achievements), 0) = 0
    and is_guest = coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), false)
  );

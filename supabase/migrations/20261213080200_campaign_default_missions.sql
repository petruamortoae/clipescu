-- A campaign made in the company form had no missions and no start date. The app now adds
-- both (lib/missions/defaults.ts, the launch action). This repairs the campaigns made before.
-- No policy changes: RLS stays on, and missions are still written only by the service role.

-- One mission of each kind per campaign, so a double click cannot add the set twice.
create unique index if not exists missions_campaign_code_key on public.missions (campaign_id, code);

-- The same five missions as NOVA1. The seeded demo campaigns (ids 40000000-0000-4000-8000-…)
-- stay as the seed made them, here and in ensureDefaultMissions (lib/missions/defaults.ts):
-- the two must skip the same ids.
insert into public.missions (campaign_id, code, title, description, target, reward_points)
select c.id, m.code, m.title, m.description, m.target, m.reward_points
from public.campaigns c
cross join (values
  ('first_clip', 'Primul clip', 'Ai primul clip aprobat în campanie.', 1, 100),
  ('own_angle', 'Unghiul tău', 'Ai aprobat un clip făcut din cererea ta.', 1, 150),
  ('three_week', 'Trei într-o săptămână', 'Ai 3 clipuri aprobate în 7 zile.', 3, 200),
  ('ten_k', 'Zece mii', 'Un clip trece de 10.000 de vizualizări verificate.', 10000, 300),
  ('top_ten', 'În primii zece', 'Ajungi în top 10 în clasamentul campaniei.', 1, 250)
) as m(code, title, description, target, reward_points)
where c.status in ('draft', 'live')
  and lower(c.id::text) not like '40000000-0000-4000-8000-%'
on conflict (campaign_id, code) do nothing;

-- A campaign that is live or over started at the latest when it was created.
update public.campaigns set starts_at = created_at
where starts_at is null and status in ('live', 'ended') and created_at is not null;

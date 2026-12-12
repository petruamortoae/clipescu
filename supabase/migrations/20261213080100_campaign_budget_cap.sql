-- Finding 20: the campaign budget is the ceiling of what a campaign pays.
-- From now on `clipper_stats.earnings_ron` stays under `campaigns.budget_ron` on every write
-- (lib/points/budget.ts, and save_clipper_stats in 20261213080150_budget_cap_atomic.sql).
-- This brings the rows saved before under the budget, once, by rule 3 of that file: every clipper
-- of a campaign that is over its budget keeps the same part of what was held, rounded down to
-- cents. Nobody loses by the order of the rows. Ended campaigns too: their budget is a ceiling
-- as well. Campaigns at or under the budget are not touched. No schema change, RLS untouched.
update public.clipper_stats s
set earnings_ron = t.scaled
from (
  select h.clipper_id, h.campaign_id,
    -- Whole cents and an integer division, so the result never rounds up.
    round(div(h.held * b.budget, sum(h.held) over (partition by h.campaign_id)) / 100, 2) as scaled
  from (
    select clipper_id, campaign_id, round(earnings_ron * 100) as held from public.clipper_stats
  ) h
  join (
    select id, round(greatest(budget_ron, 0) * 100) as budget from public.campaigns
  ) b on b.id = h.campaign_id
  where h.campaign_id in (
    select x.campaign_id from public.clipper_stats x join public.campaigns c on c.id = x.campaign_id
    group by x.campaign_id, c.budget_ron
    having sum(round(x.earnings_ron * 100)) > round(greatest(c.budget_ron, 0) * 100))
) t
where s.clipper_id = t.clipper_id and s.campaign_id = t.campaign_id
  and s.earnings_ron is distinct from t.scaled;

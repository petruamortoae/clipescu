// Numbers behind the score and the analytics pages (shared PRD, section 16). Pure.

export type Reading = { views: number; likes: number; comments: number; shares: number };

/** Below this, a missing like says nothing. */
const MIN_VIEWS = 1000;
const MAX_JUMP = 20_000;

const reactions = (reading: Reading) => reading.likes + reading.comments + reading.shares;

/**
 * Views that look bought. `readings` are the last two, newest first. `cleared` is the time a
 * person from the company looked at the clip and found the views real: no check after that.
 */
export function isSuspicious([last, previous]: Reading[], cleared: string | null = null): boolean {
  if (cleared) return false;
  if (!last || last.views < MIN_VIEWS) return false;
  if (reactions(last) / last.views < 0.005) return true;
  return Boolean(
    previous &&
      last.views - previous.views > MAX_JUMP &&
      reactions(last) === reactions(previous),
  );
}

type PayRules = {
  min_views_threshold: number;
  max_paid_views_per_clip: number;
  rate_per_1k_ron: number;
};

/** What the clipper earns for one clip, in RON. */
export function earnings(views: number, rules: PayRules): number {
  if (views < rules.min_views_threshold) return 0;
  return (Math.min(views, rules.max_paid_views_per_clip) / 1000) * Number(rules.rate_per_1k_ron);
}

export type ResultDay = { day: string; value: number; is_baseline: boolean };
export type Lift = {
  value: number;
  /** Share above what these days usually bring. */
  percent: number;
  /** Average of a usual day. */
  baseline: number;
};

/** Campaign results above the usual day. Null without both kinds of days. */
export function campaignLift(days: ResultDay[]): Lift | null {
  const usual = days.filter((day) => day.is_baseline);
  const campaign = days.filter((day) => !day.is_baseline);
  if (!usual.length || !campaign.length) return null;
  const sum = (list: ResultDay[]) => list.reduce((total, { value }) => total + value, 0);
  const baseline = sum(usual) / usual.length;
  const expected = baseline * campaign.length;
  const value = sum(campaign) - expected;
  return { value: Math.round(value), percent: expected ? value / expected : 0, baseline };
}

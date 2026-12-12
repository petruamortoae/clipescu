/** Superfan score of one clip, 0 to 100 (shared PRD, section 16). Pure. */
export type ScoreInput = {
  views: number;
  /** All clips of the campaign together, and its most watched clip. */
  campaignViews: number;
  bestViews: number;
  /** Campaign results above the baseline. Null when the company sent no results yet. */
  lift: number | null;
  comments: { total: number; positive: number; aboutArtist: number };
  shareRate: number;
  bestShareRate: number;
  /** Of the clipper: share of clips approved on the first try, active days out of the last 7. */
  firstPassRate: number;
  activeDays: number;
};

export type Score = {
  impact: number;
  reaction: number;
  consistency: number;
  total: number;
  est_result: number | null;
};

const percent = (part: number, whole: number) =>
  whole > 0 ? Math.min(100, Math.max(0, (part / whole) * 100)) : 0;
const round = (value: number) => Math.round(value * 10) / 10;

export function computeScore(input: ScoreInput): Score {
  const { views, lift, comments } = input;
  // A clip's share of the lift is its share of the views, so against the best clip
  // the lift itself cancels out.
  const impact = lift !== null && lift <= 0 ? 0 : percent(views, input.bestViews);
  const shares = percent(input.shareRate, input.bestShareRate);
  // Without comments there is only one signal left, and it counts fully.
  const reaction = comments.total
    ? 0.6 * percent(comments.positive, comments.total) +
      0.2 * percent(comments.aboutArtist, comments.total) +
      0.2 * shares
    : shares;
  const consistency = 0.5 * percent(input.firstPassRate, 1) + 0.5 * percent(input.activeDays, 7);
  return {
    impact: round(impact),
    reaction: round(reaction),
    consistency: round(consistency),
    total: round(0.5 * impact + 0.3 * reaction + 0.2 * consistency),
    est_result:
      lift === null
        ? null
        : Math.round((Math.max(0, lift) * views) / Math.max(1, input.campaignViews)),
  };
}

export const levels = [
  { name: "Bronz", min: 0 }, { name: "Argint", min: 2000 },
  { name: "Aur", min: 10000 }, { name: "Platina", min: 50000 },
] as const;

/** "Platina" in the database, "Platină" on the screen. */
export const levelName = (level: string) => (level === "Platina" ? "Platină" : level);

export function levelProgress(points: number) {
  const index = levels.reduce((rank, level, i) => points >= level.min ? i : rank, 0);
  const current = levels[index], next = levels[index + 1];
  return { level: current.name, index, next: next?.name ?? null, remaining: next ? next.min - points : 0,
    percent: next ? Math.max(0, (points - current.min) / (next.min - current.min) * 100) : 100 };
}

/** Section 27.2: what a reading adds. Points already given are never taken back. */
export function viewPointsDue(verifiedViews: number, alreadyAwarded: number) {
  return Math.max(0, Math.floor(verifiedViews / 100) - alreadyAwarded);
}

/** Section 27.3: for a streak that ends with the settled day. */
export function streakMultiplier(days: number) {
  return days >= 7 ? 1.5 : days >= 3 ? 1.2 : 1;
}

/** Section 27.4: `points` are the view, first-pass and campaign points of one campaign. */
export function impactBonus(points: number, score: number, campaignMedian: number | null) {
  return campaignMedian !== null && score > campaignMedian ? Math.round(points * .25) : 0;
}

export type PointsInput = {
  status: string; views: number; threshold: number; cap: number; rate: number; campaignPoints: number;
  firstPass?: boolean; violation?: boolean; flagged?: boolean;
  /** A QR guest post: it plays for points and the ranking, never for lei. */
  unpaid?: boolean;
};

/** One clip. The cap is only for paid views, points have none. */
export function computePoints(input: PointsInput) {
  const approved = input.status === "approved" || input.status === "posted";
  const verified = approved && !input.flagged ? Math.max(0, Math.floor(input.views)) : 0;
  const qualifies = approved && !input.flagged && verified >= input.threshold;
  const payable = qualifies && !input.unpaid ? Math.min(verified, input.cap) : 0;
  const viewPoints = input.status === "posted" ? viewPointsDue(verified, 0) : 0;
  const kinds = {
    first_pass: approved && input.firstPass ? 50 : 0,
    campaign_clip: qualifies ? input.campaignPoints : 0,
    violation: input.status === "rejected" && input.violation ? -100 : 0,
  };
  return { kinds, viewPoints, total: viewPoints + kinds.first_pass + kinds.campaign_clip + kinds.violation,
    verified, payable, earnings: payable / 1000 * input.rate };
}

const dayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest" });
/** The Bucharest calendar day, "2026-12-12". `later` moves it by whole days. */
export function dayString(timestamp: string | Date, later = 0) {
  const day = dayFormat.format(new Date(timestamp));
  return later ? new Date(Date.parse(day) + later * 86400000).toISOString().slice(0, 10) : day;
}
export function dayNumber(timestamp: string | Date) {
  return Date.parse(dayString(timestamp)) / 86400000;
}

export function streaks(days: number[], today = dayNumber(new Date())) {
  const byDay = new Map<number, number>();
  let longest = 0;
  for (const day of [...new Set(days)].sort((a, b) => a - b)) {
    const value = (byDay.get(day - 1) ?? 0) + 1;
    byDay.set(day, value);
    longest = Math.max(longest, value);
  }
  return { byDay, longest, current: byDay.get(today) ?? byDay.get(today - 1) ?? 0 };
}

export function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function rewardEligible(points: number, minLevel: string, cost: number) {
  const level = levels.find((item) => item.name === minLevel.replace("ă", "a"));
  return !!level && points >= Math.max(level.min, cost);
}

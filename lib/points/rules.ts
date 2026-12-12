export const levels = [
  { name: "Bronz", min: 0 }, { name: "Argint", min: 2000 },
  { name: "Aur", min: 10000 }, { name: "Platina", min: 50000 },
] as const;

export function levelProgress(points: number) {
  const index = levels.reduce((rank, level, i) => points >= level.min ? i : rank, 0);
  const current = levels[index], next = levels[index + 1];
  return { level: current.name, index, next: next?.name ?? null, remaining: next ? next.min - points : 0,
    percent: next ? Math.max(0, (points - current.min) / (next.min - current.min) * 100) : 100 };
}

export type Reading = { views: number; likes: number; comments: number; shares: number };
const engagement = (m: Reading) => m.likes + m.comments + m.shares;

export function suspicious(latest: Reading, previous?: Reading) {
  return latest.views > 0 && (engagement(latest) / latest.views < .005 ||
    (!!previous && latest.views - previous.views > 20000 && engagement(latest) === engagement(previous)));
}

export type PointsInput = {
  status: string; views: number; threshold: number; cap: number; rate: number; campaignPoints: number;
  firstPass?: boolean; ownAngle?: boolean; violation?: boolean; flagged?: boolean;
  streak?: number; score?: number | null; median?: number | null;
};

export function computePoints(input: PointsInput) {
  const approved = input.status === "approved" || input.status === "posted";
  const verified = approved && !input.flagged ? Math.max(0, Math.floor(input.views)) : 0;
  const qualifies = approved && !input.flagged && verified >= input.threshold;
  const payable = qualifies ? Math.min(verified, input.cap) : 0;
  const kinds = {
    views: Math.min(5000, Math.floor(verified / 100)),
    first_pass: approved && input.firstPass ? 50 : 0,
    own_angle: approved && input.ownAngle ? 100 : 0,
    campaign_clip: qualifies ? input.campaignPoints : 0,
    violation: input.status === "rejected" && input.violation ? -100 : 0,
    impact_bonus: 0, streak_3: 0, streak_7: 0,
  };
  const base = kinds.views + kinds.first_pass + kinds.own_angle + kinds.campaign_clip;
  if (input.score != null && input.median != null && input.score > input.median) {
    kinds.impact_bonus = Math.round(base * .25);
  }
  const points = base + kinds.impact_bonus;
  if ((input.streak ?? 0) >= 7) kinds.streak_7 = Math.round(points * .5);
  else if ((input.streak ?? 0) >= 3) kinds.streak_3 = Math.round(points * .2);
  return { kinds, total: points + kinds.streak_3 + kinds.streak_7 + kinds.violation,
    verified, payable, earnings: payable / 1000 * input.rate };
}

const dayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest" });
export function dayNumber(timestamp: string | Date) {
  return Date.parse(dayFormat.format(new Date(timestamp))) / 86400000;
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

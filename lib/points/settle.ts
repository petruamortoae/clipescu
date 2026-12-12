import { createAdminClient } from "../supabase/admin";
import { rows, type Admin } from "./activity";
import { recomputeBatch } from "./batch";
import { dayString, streakMultiplier } from "./rules";

// Streak bonus, shared PRD section 27.3. A day runs from midnight to midnight in Bucharest.

type DayPoints = { day: string; clipper_id: string; campaign_id: string | null; points: number };
export type Settlement = {
  clipper_id: string; day: string; base_points: number; streak_length: number;
  multiplier: number; bonus_points: number; campaign_id: string | null;
};

/** Pure. `postingDays` holds the days with at least one posted clip. */
export function settlementFor(clipperId: string, day: string, postingDays: ReadonlySet<string>,
  points: DayPoints[], ended: ReadonlySet<string> = new Set()): Settlement {
  let streak_length = 0;
  while (postingDays.has(dayString(day, -streak_length))) streak_length++;
  const mine = points.filter((row) => row.clipper_id === clipperId && row.day === day);
  const base_points = mine.reduce((sum, row) => sum + row.points, 0);
  const multiplier = streakMultiplier(streak_length);
  // One bonus for all campaigns. It counts in the one that brought the most points that day,
  // because rankings and levels are sums per campaign. Final ranks do not move any more.
  const perCampaign = new Map<string, number>();
  for (const { campaign_id: id, points } of mine) if (id) perCampaign.set(id, (perCampaign.get(id) ?? 0) + points);
  const [campaign_id = null] = [...perCampaign].sort(([a, x], [b, y]) =>
    Number(ended.has(a)) - Number(ended.has(b)) || y - x || a.localeCompare(b)).map(([id]) => id);
  return {
    clipper_id: clipperId, day, base_points, streak_length, multiplier, campaign_id,
    bonus_points: Math.round(base_points * (multiplier - 1)),
  };
}

const PAGE = 1000;
async function every<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const next = rows(await page(from, from + PAGE - 1));
    all.push(...next);
    if (next.length < PAGE) return all;
  }
}

type Options = { clippers?: string[]; /** For history: the bonuses do not play on the dashboard. */ seen?: boolean };

export async function settleDays(days: string[], { clippers, seen = false }: Options = {}, db: Admin = createAdminClient()) {
  const people = clippers ?? (await every((from, to) =>
    db.from("profiles").select("id").eq("role", "clipper").order("id").range(from, to))).map(({ id }) => id);
  const [posts, points, closed] = await Promise.all([
    every((from, to) => {
      const query = db.from("submissions").select("clipper_id, posted_at").eq("status", "posted").not("posted_at", "is", null);
      return (clippers ? query.in("clipper_id", clippers) : query).order("id").range(from, to);
    }),
    every((from, to) => db.rpc("day_points", { p_days: days, ...(clippers && { p_clippers: clippers }) }).range(from, to)),
    db.from("campaigns").select("id").eq("status", "ended"),
  ]);
  const postingDays = new Map<string, Set<string>>();
  for (const { clipper_id, posted_at } of posts) {
    const own = postingDays.get(clipper_id) ?? new Set<string>();
    postingDays.set(clipper_id, own.add(dayString(posted_at!)));
  }
  const ended = new Set(rows(closed).map(({ id }) => id));
  const plan = days.flatMap((day) => people.map((id) =>
    settlementFor(id, day, postingDays.get(id) ?? new Set(), points, ended)));

  // A clipper whose day is already settled is skipped in the database.
  let settled = 0;
  for (let i = 0; i < plan.length; i += 500) {
    settled += rows(await db.rpc("apply_settlements", { p_rows: plan.slice(i, i + 500), p_seen: seen }));
  }
  // Also after a run that stopped here: the totals follow the saved bonuses.
  const bonuses = await every((from, to) => {
    const query = db.from("point_events").select("clipper_id, campaign_id, points, day")
      .eq("kind", "streak_bonus").in("day", days);
    return (clippers ? query.in("clipper_id", clippers) : query).order("id").range(from, to);
  });
  await recomputeBatch(db, bonuses.flatMap(({ clipper_id, campaign_id }) => campaign_id ? [{ clipper_id, campaign_id }] : []));
  return { settled, bonuses };
}

/** Closes one day for all clippers. A second run for the same day changes nothing. */
export async function settleDay(day: string) {
  return settleDays([day]);
}

/** The new rules start on this day. Earlier days have no bonus to give. */
const FIRST_DAY = "2026-12-12";

/** The last 7 days that ended, for the nights when the worker was off. Settled days stay as they are. */
export async function settlePast(now = new Date()) {
  const days = Array.from({ length: 7 }, (_, i) => dayString(now, i - 7)).filter((day) => day >= FIRST_DAY);
  return { days, ...days.length ? await settleDays(days) : { settled: 0, bonuses: [] } };
}

import type { Tables } from "@/types/database";
import { createAdminClient } from "../supabase/admin";
import { isSuspicious, type Reading } from "../score/results";
import { dayNumber, streaks } from "./rules";

export type Admin = ReturnType<typeof createAdminClient>;

export function rows<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  if (result.data === null) throw new Error("Missing query result");
  return result.data;
}

const PAGE = 1000;
/** All rows of a query, page by page: the API returns at most 1,000 at once. */
export async function every<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const next = rows(await page(from, from + PAGE - 1));
    all.push(...next);
    if (next.length < PAGE) return all;
  }
}

// Both the worker and Next.js use this module. Keep it independent of Next's request context.
function violation(value: unknown) {
  return Array.isArray(value) && value.some((check) =>
    check?.pass === false && (check.rule === "meaning" || check.rule === "banned"));
}

export type ActivityClip = Pick<Tables<"submissions">,
  "id" | "campaign_id" | "library_clip_id" | "status" | "first_pass" | "verdict" | "created_at" | "posted_at" | "view_points_awarded" | "flag_cleared_at" | "guest_post">;

export function buildActivity(name: string, clips: ActivityClip[], metrics: Map<string, Reading[]>,
  scores: Map<string, number>, artists: Map<string, string>, owned: Map<string, string>) {
  const records = clips.map((s) => {
    const readings = metrics.get(s.id) ?? [];
    const [latest] = readings;
    const approved = s.status === "posted" || s.status === "approved";
    const flagged = isSuspicious(readings, s.flag_cleared_at);
    const date = s.created_at ?? s.posted_at;
    return {
      id: s.id, campaignId: s.campaign_id, status: s.status, approved, firstPass: s.first_pass === true,
      day: date ? dayNumber(date) : null,
      postedDay: s.status === "posted" && s.posted_at ? dayNumber(s.posted_at) : null, artist: artists.get(s.campaign_id),
      ownAngle: !!s.library_clip_id && owned.get(s.library_clip_id) === s.campaign_id,
      violation: s.status === "rejected" && violation(s.verdict), score: scores.get(s.id) ?? null,
      verified: approved && !flagged ? latest?.views ?? 0 : 0, flagged,
      awarded: s.view_points_awarded, unpaid: s.guest_post,
    };
  });
  const streak = streaks(records.flatMap((s) => s.postedDay ?? []));
  return { name, records, streak };
}

export type Activity = ReturnType<typeof buildActivity>;

type Position = { points: number; verified_views: number };
export function rankIn(list: (Position & { clipper_id: string })[], clipperId: string, current?: Position) {
  const others = list.filter((row) => row.clipper_id !== clipperId);
  const mine = current ?? list.find((row) => row.clipper_id === clipperId);
  if (!mine) return Infinity;
  return 1 + others.filter((row) => row.points > mine.points || (row.points === mine.points &&
    (row.verified_views > mine.verified_views || (row.verified_views === mine.verified_views && row.clipper_id < clipperId)))).length;
}

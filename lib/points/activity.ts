import type { Tables } from "@/types/database";
import { createAdminClient } from "../supabase/admin";
import { isSuspicious, type Reading } from "../score/results";
import { dayNumber, median, streaks } from "./rules";

export type Admin = ReturnType<typeof createAdminClient>;

export function rows<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  if (result.data === null) throw new Error("Missing query result");
  return result.data;
}

function violation(value: unknown) {
  return Array.isArray(value) && value.some((check) =>
    check?.pass === false && (check.rule === "meaning" || check.rule === "banned"));
}

// Both the worker and Next.js use this loader. Keep it independent of Next's request context.
export async function activityFor(clipperId: string, db = createAdminClient()) {
  const [profile, submissions, prompts] = await Promise.all([
    db.from("profiles").select("display_name").eq("id", clipperId).eq("role", "clipper").single(),
    db.from("submissions").select("id, campaign_id, library_clip_id, status, first_pass, verdict, created_at, posted_at")
      .eq("clipper_id", clipperId).in("status", ["posted", "approved", "rejected"]),
    db.from("library_clips").select("id, campaign_id").eq("requested_by", clipperId).eq("origin", "prompt"),
  ]);
  const owned = new Map(rows(prompts).map((row) => [row.id, row.campaign_id]));
  const clips = rows(submissions);
  const ids = clips.map((row) => row.id);
  const campaigns = [...new Set(clips.map((row) => row.campaign_id))];
  const scores = new Map<string, number>();
  const metrics = new Map<string, Reading[]>();
  const artists = new Map<string, string>();
  if (ids.length) {
    const artistRows = rows(await db.from("campaigns").select("id, artist_slug").in("id", campaigns));
    for (const row of artistRows) artists.set(row.id, row.artist_slug);
    for (let i = 0; i < ids.length; i += 100) {
      const batch = ids.slice(i, i + 100);
      const totals = rows(await db.from("scores").select("submission_id, total").in("submission_id", batch));
      for (const row of totals) if (row.total != null) scores.set(row.submission_id, row.total);
      // The newest two samples per clip detect a jump without summing cumulative snapshots.
      for (let offset = 0; ; offset += 500) {
        const readings = rows(await db.from("submission_metrics")
          .select("submission_id, views, likes, comments, shares, captured_at, id")
          .in("submission_id", batch).order("captured_at", { ascending: false, nullsFirst: false })
          .order("id").range(offset, offset + 499));
        for (const m of readings) {
          const samples = metrics.get(m.submission_id) ?? [];
          if (samples.length < 2) samples.push(m);
          metrics.set(m.submission_id, samples);
        }
        if (readings.length < 500 || batch.every((id) => metrics.get(id)?.length === 2)) break;
      }
    }
  }
  return buildActivity(rows(profile).display_name, clips, metrics, scores, artists, owned);
}

export type ActivityClip = Pick<Tables<"submissions">,
  "id" | "campaign_id" | "library_clip_id" | "status" | "first_pass" | "verdict" | "created_at" | "posted_at">;

export function buildActivity(name: string, clips: ActivityClip[], metrics: Map<string, Reading[]>,
  scores: Map<string, number>, artists: Map<string, string>, owned: Map<string, string>) {
  const records = clips.map((s) => {
    const readings = metrics.get(s.id) ?? [];
    const [latest] = readings;
    const approved = s.status === "posted" || s.status === "approved";
    const flagged = isSuspicious(readings);
    const date = s.created_at ?? s.posted_at;
    return {
      id: s.id, campaignId: s.campaign_id, status: s.status, approved, firstPass: s.first_pass === true,
      day: date ? dayNumber(date) : null, artist: artists.get(s.campaign_id),
      ownAngle: !!s.library_clip_id && owned.get(s.library_clip_id) === s.campaign_id,
      violation: s.status === "rejected" && violation(s.verdict), score: scores.get(s.id) ?? null,
      verified: approved && !flagged ? latest?.views ?? 0 : 0, flagged,
    };
  });
  const streak = streaks(records.flatMap((s) => s.approved && s.day !== null ? [s.day] : []));
  return { name, records, streak };
}

export type Activity = Awaited<ReturnType<typeof activityFor>>;

export async function campaignMedian(db: Admin, id: string) {
  const totals = rows(await db.from("scores").select("total, submissions!inner(campaign_id)")
    .eq("submissions.campaign_id", id));
  return median(totals.flatMap((s) => s.total == null ? [] : [s.total]));
}

export async function rankOf(db: Admin, campaignId: string, clipperId: string,
  current?: { points: number; verified_views: number }) {
  const list = rows(await db.from("clipper_stats").select("clipper_id, points, verified_views")
    .eq("campaign_id", campaignId));
  return rankIn(list, clipperId, current);
}

type Position = { points: number; verified_views: number };
export function rankIn(list: (Position & { clipper_id: string })[], clipperId: string, current?: Position) {
  const others = list.filter((row) => row.clipper_id !== clipperId);
  const mine = current ?? list.find((row) => row.clipper_id === clipperId);
  if (!mine) return Infinity;
  return 1 + others.filter((row) => row.points > mine.points || (row.points === mine.points &&
    (row.verified_views > mine.verified_views || (row.verified_views === mine.verified_views && row.clipper_id < clipperId)))).length;
}

import type { Tables } from "@/types/database";
import { checkAchievements } from "../achievements/award";
import { updateMissions } from "../missions/update";
import { createAdminClient } from "../supabase/admin";
import { activityFor, campaignMedian, rows, type Activity } from "./activity";
import { writeClipEvents } from "./events";
import { computePoints, levelProgress } from "./rules";

type Snapshot = {
  activity: Activity;
  campaign: Pick<Tables<"campaigns">, "min_views_threshold" | "max_paid_views_per_clip" | "rate_per_1k_ron" | "campaign_points">;
  median: number | null;
};

function summarize(campaignId: string, { activity, campaign, median }: Snapshot) {
  const clips = activity.records.filter((row) => row.campaignId === campaignId);
  const scores = clips.flatMap((clip) => clip.approved && clip.score !== null ? [clip.score] : []);
  const details = clips.map((clip) => ({
    id: clip.id,
    ...computePoints({
      status: clip.status, firstPass: clip.firstPass, ownAngle: clip.ownAngle, violation: clip.violation,
      views: clip.verified, flagged: clip.flagged, threshold: campaign.min_views_threshold,
      cap: campaign.max_paid_views_per_clip, rate: campaign.rate_per_1k_ron, campaignPoints: campaign.campaign_points,
      score: clip.score, median, streak: clip.day === null ? 0 : activity.streak.byDay.get(clip.day),
    }),
  }));
  const verified = details.reduce((sum, item) => sum + item.verified, 0);
  const stats = {
    campaign_id: campaignId, display_name: activity.name, verified_views: verified,
    approved_clips: clips.filter((clip) => clip.approved).length, streak_days: activity.streak.current,
    earnings_ron: Number(details.reduce((sum, item) => sum + item.earnings, 0).toFixed(2)),
    superfan_score: scores.length ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)) : 0,
  };
  return { details, stats };
}

// The simulator loads snapshots together and commits the results in a single batch.
export function recomputeStats(clipperId: string, campaignId: string): Promise<void>;
export function recomputeStats(clipperId: string, campaignId: string, snapshot: Snapshot): Promise<ReturnType<typeof summarize>>;
export async function recomputeStats(clipperId: string, campaignId: string, snapshot?: Snapshot):
  Promise<void | ReturnType<typeof summarize>> {
  if (snapshot) return summarize(campaignId, snapshot);
  const db = createAdminClient();
  const [activity, terms, median] = await Promise.all([
    activityFor(clipperId, db),
    db.from("campaigns").select("min_views_threshold, max_paid_views_per_clip, rate_per_1k_ron, campaign_points")
      .eq("id", campaignId).single(),
    campaignMedian(db, campaignId),
  ]);
  const campaign = rows(terms);
  const { details, stats: summary } = summarize(campaignId, { activity, campaign, median });
  const base = await writeClipEvents(db, clipperId, campaignId, details);
  await updateMissions(clipperId, campaignId, activity, { points: base, verified_views: summary.verified_views });

  const [events, previous] = await Promise.all([
    db.from("point_events").select("points").eq("clipper_id", clipperId).eq("campaign_id", campaignId),
    db.from("clipper_stats").select("campaign_id, points, level, verified_views, earnings_ron, approved_clips, superfan_score, streak_days, display_name")
      .eq("clipper_id", clipperId),
  ]);
  const points = rows(events).reduce((sum, event) => sum + event.points, 0);
  const stats = rows(previous);
  const other = stats.filter((row) => row.campaign_id !== campaignId);
  const total = other.reduce((sum, row) => sum + row.points, points);
  const { level } = levelProgress(total);
  const next = { ...summary, points, level };
  const saved = stats.find((row) => row.campaign_id === campaignId);
  if (!saved || (Object.keys(next) as (keyof typeof next)[]).some((key) => saved[key] !== next[key])) {
    const { error } = await db.from("clipper_stats").upsert({
      ...next, clipper_id: clipperId, updated_at: new Date().toISOString(),
    });
    if (error) throw error;
  }
  if (other.some((row) => row.level !== level || row.streak_days !== activity.streak.current)) {
    const { error } = await db.from("clipper_stats").update({ level, streak_days: activity.streak.current })
      .eq("clipper_id", clipperId).in("campaign_id", other.map((row) => row.campaign_id));
    if (error) throw error;
  }
  await checkAchievements(clipperId, activity);
}

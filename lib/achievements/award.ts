import { activityFor, rankOf, rows, type Activity } from "../points/activity";
import { createAdminClient } from "../supabase/admin";

/** Returns only codes inserted by this invocation, including during simultaneous reviews. */
export async function checkAchievements(clipperId: string, snapshot?: Activity): Promise<string[]> {
  const db = createAdminClient();
  const activity = snapshot ?? await activityFor(clipperId, db);
  const clips = activity.records.filter((row) => row.approved);
  if (!clips.length) return [];
  const earned = new Map<string, string>();
  const add = (code: string, clip = clips[0]) => earned.set(code, clip.campaignId);
  add("first_clip");
  if (clips.filter((row) => row.firstPass).length >= 5) add("first_pass_5");
  const own = clips.filter((row) => row.ownAngle);
  if (own.length >= 3) add("own_angle_3", own[2]);
  const best = clips.reduce((a, b) => a.verified >= b.verified ? a : b);
  if (best.verified > 10000) add("views_10k", best);
  if (best.verified > 100000) add("views_100k", best);
  if (activity.streak.longest >= 7) add("streak_7");
  if (clips.length >= 10 && !activity.records.some((row) => row.violation)) add("clean_10");
  if (new Set(clips.map((row) => row.artist).filter(Boolean)).size >= 3) add("multi_artist");

  const ids = [...new Set(clips.map((row) => row.campaignId))];
  const ended = rows(await db.from("campaigns").select("id").in("id", ids).eq("status", "ended"));
  for (const campaign of ended) {
    const rank = await rankOf(db, campaign.id, clipperId);
    if (rank <= 10) earned.set("top_10", campaign.id);
    if (rank <= 3) earned.set("podium", campaign.id);
  }
  const awards = Array.from(earned, ([achievement_code, campaign_id]) =>
    ({ achievement_code, campaign_id, clipper_id: clipperId }));
  const inserted = rows(await db.from("clipper_achievements").upsert(awards, { ignoreDuplicates: true })
    .select("achievement_code"));
  return inserted.map((row) => row.achievement_code);
}

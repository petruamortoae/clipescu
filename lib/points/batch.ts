import type { TablesInsert } from "@/types/database";
import { checkAchievements } from "../achievements/award";
import { prepareMissions } from "../missions/update";
import { buildActivity, rankIn, rows, type Admin } from "./activity";
import { clipEventPlan } from "./events";
import { levelProgress, median } from "./rules";
import { recomputeStats } from "./stats";

type Pair = { campaign_id: string; clipper_id: string };
const key = (row: Pair) => row.campaign_id + ":" + row.clipper_id;

async function readEvents(db: Admin, ids: string[], campaigns: string[]) {
  const page = (offset: number) => db.from("point_events")
    .select("id, kind, campaign_id, clipper_id, submission_id, points, created_at")
    .in("clipper_id", ids).in("campaign_id", campaigns).order("id").range(offset, offset + 499);
  const events = rows(await page(0));
  while (events.length && events.length % 500 === 0) {
    const next = rows(await page(events.length));
    if (!next.length) break;
    events.push(...next);
  }
  return events;
}

// One snapshot per participant. Two samples per clip keep the query size independent
// of how many times the stage has ticked. Global streaks and levels include other campaigns.
export async function recomputeBatch(db: Admin, changed: Pair[]) {
  if (!changed.length) return;
  const pairs = new Map(changed.map((row) => [key(row), row]));
  const ids = [...new Set(changed.map((row) => row.clipper_id))];
  const campaigns = [...new Set(changed.map((row) => row.campaign_id))];
  const [profiles, terms, clips, totals, existing, missions, progress, awards, events] = await Promise.all([
    db.from("profiles").select("id, display_name").in("id", ids).eq("role", "clipper"),
    db.from("campaigns").select("id, artist_slug, min_views_threshold, max_paid_views_per_clip, rate_per_1k_ron, campaign_points"),
    db.from("submissions")
      .select("id, clipper_id, campaign_id, library_clip_id, status, first_pass, verdict, created_at, posted_at, library_clips(origin, requested_by, campaign_id), scores(total), submission_metrics(views, likes, comments, shares)")
      .in("clipper_id", ids).in("status", ["posted", "approved", "rejected"])
      .order("captured_at", { ascending: false, nullsFirst: false, referencedTable: "submission_metrics" })
      .order("id", { referencedTable: "submission_metrics" }).limit(2, { referencedTable: "submission_metrics" }),
    db.from("scores").select("total, submissions!inner(campaign_id)").in("submissions.campaign_id", campaigns),
    db.from("clipper_stats").select("clipper_id, campaign_id, points, verified_views, level, streak_days"),
    db.from("missions").select("id, campaign_id, code, target, reward_points").in("campaign_id", campaigns),
    db.from("mission_progress").select("clipper_id, mission_id, progress, completed_at").in("clipper_id", ids),
    db.from("clipper_achievements").select("clipper_id, achievement_code").in("clipper_id", ids),
    readEvents(db, ids, campaigns),
  ]);

  const byCampaign = new Map(rows(terms).map((c) => [c.id, c]));
  const artists = new Map(rows(terms).map((c) => [c.id, c.artist_slug]));
  const medians = new Map(campaigns.map((id) => [id, median(rows(totals).flatMap((r) =>
    r.submissions?.campaign_id === id && r.total != null ? [r.total] : []))]));
  const activity = new Map(rows(profiles).map((profile) => {
    const mine = rows(clips).filter((s) => s.clipper_id === profile.id);
    const owned = new Map<string, string>();
    const scores = new Map<string, number>();
    for (const clip of mine) {
      const library = clip.library_clips;
      if (clip.library_clip_id && library?.origin === "prompt" && library.requested_by === profile.id) {
        owned.set(clip.library_clip_id, library.campaign_id);
      }
      if (clip.scores?.total != null) scores.set(clip.id, clip.scores.total);
    }
    const metrics = new Map(mine.map((s) => [s.id, s.submission_metrics]));
    return [profile.id, buildActivity(profile.display_name, mine, metrics, scores, artists, owned)];
  }));

  const earned = new Set(events.map((e) => e.id));
  const pending = await Promise.all(Array.from(pairs.values(), async ({ clipper_id, campaign_id }) => {
    const snapshot = activity.get(clipper_id);
    const campaign = byCampaign.get(campaign_id);
    if (!snapshot || !campaign) throw new Error("Missing participant or campaign");
    const { details, stats } = await recomputeStats(clipper_id, campaign_id, {
      campaign, activity: snapshot, median: medians.get(campaign_id) ?? null,
    });
    const previous = events.filter((e) => e.clipper_id === clipper_id && e.campaign_id === campaign_id);
    const plan = clipEventPlan(clipper_id, campaign_id, details, previous);
    const mission = prepareMissions(clipper_id, campaign_id,
      snapshot.records.filter((s) => s.approved && s.campaignId === campaign_id),
      rows(missions).filter((m) => m.campaign_id === campaign_id),
      rows(progress).filter((m) => m.clipper_id === clipper_id), earned);
    return { stats: { ...stats, clipper_id, points: plan.total }, changes: plan.changes, mission };
  }));

  // Resolve top-ten missions against the same provisional standings for all players.
  const untouched = rows(existing).filter((s) => !pairs.has(key(s)));
  const standings = [...untouched, ...pending.map(({ stats, mission }) => ({
    ...stats, points: stats.points + mission.bonus,
  }))];
  const rewards: TablesInsert<"point_events">[] = [];
  const updates: TablesInsert<"mission_progress">[] = [];
  for (const { stats, mission } of pending) {
    const { campaign_id, clipper_id } = stats;
    const rank = rankIn(standings.filter((s) => s.campaign_id === campaign_id), clipper_id);
    const result = mission.finish(rank);
    updates.push(...result.changed);
    for (const reward of result.awards) {
      if (!reward.id || earned.has(reward.id)) continue;
      earned.add(reward.id);
      stats.points += reward.points;
      rewards.push(reward);
    }
  }

  const changes = pending.flatMap((p) => p.changes);
  const writes = await Promise.all([
    changes.length ? db.from("point_events").upsert(changes) : null,
    updates.length ? db.from("mission_progress").upsert(updates) : null,
    rewards.length ? db.from("point_events").upsert(rewards, { ignoreDuplicates: true }) : null,
  ]);
  for (const write of writes) if (write?.error) throw write.error;
  const all = [...untouched, ...pending.map((p) => p.stats)];
  const levels = new Map(ids.map((id) => [id, levelProgress(all.reduce((sum, s) =>
    s.clipper_id === id ? sum + s.points : sum, 0)).level]));
  const updated_at = new Date().toISOString();
  const saved = await db.from("clipper_stats").upsert(pending.map(({ stats }) => ({
    ...stats, updated_at, level: levels.get(stats.clipper_id),
  })));
  if (saved.error) throw saved.error;

  const unlocked = rows(awards);
  await Promise.all(ids.map(async (id) => {
    const snapshot = activity.get(id)!;
    const level = levels.get(id)!;
    const streak_days = snapshot.streak.current;
    const stale = untouched.filter((s) => s.clipper_id === id && (s.level !== level || s.streak_days !== streak_days));
    if (stale.length) {
      const { error } = await db.from("clipper_stats").update({ level, streak_days })
        .eq("clipper_id", id).in("campaign_id", stale.map((s) => s.campaign_id));
      if (error) throw error;
    }
    const codes = new Set(unlocked.filter((a) => a.clipper_id === id).map((a) => a.achievement_code));
    const best = Math.max(0, ...snapshot.records.map((s) => s.verified));
    if (!codes.has("first_clip") || (best > 10000 && !codes.has("views_10k")) ||
      (best > 100000 && !codes.has("views_100k"))) await checkAchievements(id, snapshot);
  }));
}

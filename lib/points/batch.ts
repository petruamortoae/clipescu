import type { Tables } from "@/types/database";
import { checkAchievements } from "../achievements/award";
import { missionProgress } from "../missions/update";
import { buildActivity, every, rankIn, rows, type Activity, type Admin } from "./activity";
import { shareBudget } from "./budget";
import { clipEventPlan, eventId } from "./events";
import { computePoints, levels, viewPointsDue } from "./rules";

type Pair = { campaign_id: string; clipper_id: string };
const key = (row: Pair) => row.campaign_id + ":" + row.clipper_id;

type Terms = Pick<Tables<"campaigns">,
  "id" | "min_views_threshold" | "max_paid_views_per_clip" | "rate_per_1k_ron" | "campaign_points">;

// `views` are the newest views of each clip, also of a flagged one.
function summarize({ name, records, streak }: Activity, campaign: Terms, views: ReadonlyMap<string, number>) {
  const clips = records.filter((row) => row.campaignId === campaign.id);
  const scores = clips.flatMap((clip) => clip.approved && clip.score !== null ? [clip.score] : []);
  const details = clips.map((clip) => ({
    id: clip.id, awarded: clip.awarded,
    ...computePoints({
      status: clip.status, firstPass: clip.firstPass, violation: clip.violation,
      views: clip.verified, flagged: clip.flagged, unpaid: clip.unpaid, threshold: campaign.min_views_threshold,
      cap: campaign.max_paid_views_per_clip, rate: campaign.rate_per_1k_ron, campaignPoints: campaign.campaign_points,
    }),
  }));
  const stats = {
    campaign_id: campaign.id, display_name: name,
    verified_views: details.reduce((sum, item) => sum + item.verified, 0),
    approved_clips: clips.filter((clip) => clip.approved).length, streak_days: streak.current,
    earnings_ron: Number(details.reduce((sum, item) => sum + item.earnings, 0).toFixed(2)),
    superfan_score: scores.length ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2)) : 0,
  };
  // What the flagged clips would earn once the flag is cleared. A rejected clip has nothing here.
  // Their clipper keeps these lei until the flag is decided, see ./budget.
  const disputed = Number(clips.filter((clip) => clip.flagged && clip.approved).reduce((sum, clip) => sum + computePoints({
    status: clip.status, views: views.get(clip.id) ?? 0, unpaid: clip.unpaid, threshold: campaign.min_views_threshold,
    cap: campaign.max_paid_views_per_clip, rate: campaign.rate_per_1k_ron, campaignPoints: campaign.campaign_points,
  }).earnings, 0).toFixed(2));
  return { details, stats, disputed };
}

// The view points are counted in the database, one row per reading. The running total is on the clip.
async function readEvents(db: Admin, ids: string[], campaigns: string[]) {
  const page = (offset: number) => db.from("point_events")
    .select("id, kind, campaign_id, clipper_id, submission_id, points, created_at, day")
    .neq("kind", "views").in("clipper_id", ids).in("campaign_id", campaigns).order("id").range(offset, offset + 499);
  const events = rows(await page(0));
  while (events.length && events.length % 500 === 0) {
    const next = rows(await page(events.length));
    if (!next.length) break;
    events.push(...next);
  }
  // An event saved between two pages can push the last row of one into the next.
  return [...new Map(events.map((event) => [event.id, event])).values()];
}

// One snapshot per participant. Two samples per clip keep the query size independent
// of how many times the stage has ticked. Global streaks and levels include other campaigns.
// `seen` is for history: levels and trophies are saved, but do not play on the clipper's screen.
export async function recomputeBatch(db: Admin, changed: Pair[], seen = false) {
  if (!changed.length) return;
  const pairs = new Map(changed.map((row) => [key(row), row]));
  const ids = [...new Set(changed.map((row) => row.clipper_id))];
  const campaigns = [...new Set(changed.map((row) => row.campaign_id))];
  const [profiles, terms, clips, existing, missions, progress, events, held] = await Promise.all([
    db.from("profiles").select("id, display_name").in("id", ids).eq("role", "clipper"),
    db.from("campaigns").select("id, artist_slug, min_views_threshold, max_paid_views_per_clip, rate_per_1k_ron, campaign_points, budget_ron"),
    db.from("submissions")
      .select("id, clipper_id, campaign_id, library_clip_id, status, first_pass, verdict, created_at, posted_at, view_points_awarded, flag_cleared_at, guest_post, library_clips(origin, requested_by, campaign_id), scores(total), submission_metrics(views, likes, comments, shares)")
      .in("clipper_id", ids).in("status", ["posted", "approved", "rejected"])
      .order("captured_at", { ascending: false, nullsFirst: false, referencedTable: "submission_metrics" })
      .order("id", { referencedTable: "submission_metrics" }).limit(2, { referencedTable: "submission_metrics" }),
    db.from("clipper_stats").select("clipper_id, campaign_id, display_name, points, verified_views, approved_clips, earnings_ron, superfan_score, level, streak_days"),
    db.from("missions").select("id, campaign_id, code, target").in("campaign_id", campaigns),
    db.from("mission_progress").select("clipper_id, mission_id, progress, completed_at").in("clipper_id", ids),
    readEvents(db, ids, campaigns),
    // What every clipper of these campaigns holds now, for the budget.
    every((from, to) => db.from("clipper_stats").select("clipper_id, campaign_id, earnings_ron")
      .in("campaign_id", campaigns).order("clipper_id").order("campaign_id").range(from, to)),
  ]);

  const byCampaign = new Map(rows(terms).map((c) => [c.id, c]));
  const artists = new Map(rows(terms).map((c) => [c.id, c.artist_slug]));
  const views = new Map(rows(clips).map((s) => [s.id, s.submission_metrics[0]?.views ?? 0]));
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

  const pending = Array.from(pairs.values(), ({ clipper_id, campaign_id }) => {
    const snapshot = activity.get(clipper_id);
    const campaign = byCampaign.get(campaign_id);
    if (!snapshot || !campaign) throw new Error("Missing participant or campaign");
    const { details, stats, disputed } = summarize(snapshot, campaign, views);
    const previous = events.filter((e) => e.clipper_id === clipper_id && e.campaign_id === campaign_id);
    const plan = clipEventPlan(clipper_id, campaign_id, details, previous);
    // A clip that is flagged or no longer posted keeps its points and earns no new ones.
    const readings = details.filter((clip) => viewPointsDue(clip.viewPoints * 100, clip.awarded) > 0);
    // Only for the rank of the missions. The saved total is counted in the database.
    const viewPoints = details.reduce((sum, clip) => sum + Math.max(clip.awarded, clip.viewPoints), 0);
    return { stats: { ...stats, clipper_id, points: plan.total + viewPoints }, disputed, changes: plan.changes, readings };
  });

  // The campaign budget is the ceiling of what is paid, see ./budget. Until here the earnings are raw.
  // `save_clipper_stats` applies the same rule again from `earned_ron` and `disputed_ron`, under a lock
  // per campaign, on what is saved at that moment: two recounts at once cannot both hand out the
  // same lei. The value counted here is what that function saves where it has no budget rule yet.
  const earned = new Map(pending.map(({ stats }) => [key(stats), stats.earnings_ron]));
  for (const id of campaigns) {
    const counted = pending.filter(({ stats }) => stats.campaign_id === id);
    const ledger = shareBudget(Number(byCampaign.get(id)?.budget_ron ?? 0),
      new Map(held.filter((row) => row.campaign_id === id).map((row) => [row.clipper_id, Number(row.earnings_ron)])),
      counted.map(({ stats, disputed }) => [stats.clipper_id, stats.earnings_ron, disputed] as const));
    for (const { stats } of counted) stats.earnings_ron = ledger.get(stats.clipper_id) ?? 0;
  }

  const untouched = rows(existing).filter((s) => !pairs.has(key(s)));
  const standings = [...untouched, ...pending.map(({ stats }) => stats)];
  const updates = pending.flatMap(({ stats: { campaign_id, clipper_id } }) => missionProgress(clipper_id,
    activity.get(clipper_id)!.records.filter((s) => s.approved && s.campaignId === campaign_id),
    rankIn(standings.filter((s) => s.campaign_id === campaign_id), clipper_id),
    rows(missions).filter((m) => m.campaign_id === campaign_id),
    rows(progress).filter((m) => m.clipper_id === clipper_id)));

  const changes = pending.flatMap((p) => p.changes);
  const readings = pending.flatMap((p) => p.readings);
  // Section 25.4: the points of an approved clip fly into the XP bar. Saved before the points:
  // after a failure in between, the retry finds the points missing and comes here again.
  const rewards = changes.filter(({ kind }) => kind === "first_pass" || kind === "campaign_clip");
  if (rewards.length) {
    const { error } = await db.from("clipper_events").upsert(rewards.map((row) => ({
      id: eventId("event:" + row.id), clipper_id: row.clipper_id, kind: "points", seen,
      payload: { source: row.kind, points: row.points, campaign_id: row.campaign_id },
    })), { ignoreDuplicates: true });
    if (error) throw error;
  }
  const writes = await Promise.all([
    readings.length ? db.rpc("award_view_points", {
      p_submissions: readings.map((clip) => clip.id), p_due: readings.map((clip) => clip.viewPoints),
    }) : null,
    changes.length ? db.from("point_events").upsert(changes) : null,
    updates.length ? db.from("mission_progress").upsert(updates) : null,
  ]);
  for (const write of writes) if (write?.error) throw write.error;
  // The total and the level come from the saved events, also those written since the read above.
  // The trophies need only the clips and the final ranks, so they do not wait for it.
  const [{ error }] = await Promise.all([
    db.rpc("save_clipper_stats", {
      p_rows: pending.map(({ stats, disputed }) => ({
        ...stats, earned_ron: earned.get(key(stats)) ?? 0, disputed_ron: disputed,
        streak_days: activity.get(stats.clipper_id)!.streak.current,
      })),
      p_levels: [...levels], p_seen: seen,
    }),
    checkAchievements(ids, db, seen),
  ]);
  if (error) throw error;
}

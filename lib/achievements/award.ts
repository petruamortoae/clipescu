import { every, rows, type Admin } from "../points/activity";
import { isSuspicious } from "../score/results";
import { createAdminClient } from "../supabase/admin";
import { CATALOGUE, tierFor, type TrophyCode } from "./catalogue";
import { trophyValues } from "./values";

const JACKPOT_VIEWS = 777_777;
/** The launch period of Founding Member: the hackathon, unless the server says otherwise. */
const launch = () => ({
  start: process.env.LAUNCH_START || "2026-12-12", end: process.env.LAUNCH_END || "2026-12-13",
});

export type Unlocked = { clipper_id: string; code: string; tier: number; previous_tier: number };

/**
 * Section 26: counts the trophies of these clippers again and returns the new tiers. Safe to
 * repeat: a tier is written and announced once, and nothing goes down.
 */
export async function checkAchievements(clipperIds: string[], db: Admin = createAdminClient(), seen = false): Promise<Unlocked[]> {
  const ids = [...new Set(clipperIds)];
  if (!ids.length) return [];
  const [clips, finals, joined, jackpots, saved] = await Promise.all([
    every((from, to) => db.from("submissions")
      .select("id, clipper_id, first_pass, created_at, posted_at, flag_cleared_at, campaigns(artist_slug), submission_metrics(views, likes, comments, shares)")
      .in("clipper_id", ids).in("status", ["approved", "posted"])
      .order("captured_at", { ascending: false, nullsFirst: false, referencedTable: "submission_metrics" })
      .order("id", { referencedTable: "submission_metrics" }).limit(2, { referencedTable: "submission_metrics" })
      .order("id").range(from, to)),
    db.from("clipper_stats").select("clipper_id, campaign_id, final_rank").in("clipper_id", ids).not("final_rank", "is", null)
      // A place without an approved clip is not a result.
      .gt("approved_clips", 0),
    db.from("campaign_members").select("clipper_id, campaign_id").in("clipper_id", ids).eq("status", "accepted")
      .order("joined_at").order("campaign_id"),
    db.from("submission_metrics").select("submission_id, views, likes, comments, shares, submissions!inner(clipper_id, flag_cleared_at)")
      .eq("views", JACKPOT_VIEWS).in("submissions.clipper_id", ids),
    every((from, to) => db.from("clipper_achievements").select("clipper_id, achievement_code, value, tier, eligible")
      .in("clipper_id", ids).order("clipper_id").order("achievement_code").range(from, to)),
  ]);
  const hits = new Set(rows(jackpots)
    // Bought views do not open a trophy.
    .filter((row) => !isSuspicious([row], row.submissions.flag_cleared_at)).map((row) => row.submission_id));
  const stored = new Map(saved.map((row) => [row.clipper_id + row.achievement_code, row]));

  const changes = ids.flatMap((id) => {
    const values = trophyValues({
      clips: clips.filter((clip) => clip.clipper_id === id).map((clip) => {
        const [last] = clip.submission_metrics;
        const real = last && !isSuspicious(clip.submission_metrics, clip.flag_cleared_at);
        return {
          id: clip.id, artist: clip.campaigns?.artist_slug ?? null, firstPass: clip.first_pass === true,
          // The same date as for the points. posted_at would move when the clip is marked as posted.
          at: clip.created_at ?? clip.posted_at ?? new Date().toISOString(),
          verifiedViews: real ? last.views : 0, shares: real ? last.shares : 0,
        };
      }),
      ranks: rows(finals).filter((row) => row.clipper_id === id)
        .map((row) => ({ campaignId: row.campaign_id, rank: row.final_rank! })),
      firstCampaign: rows(joined).find((row) => row.clipper_id === id)?.campaign_id ?? null,
      jackpots: hits, launch: launch(),
    });
    return Object.entries(values).flatMap(([code, { value, eligible }]) => {
      const before = stored.get(id + code);
      const { thresholds } = CATALOGUE[code as TrophyCode];
      // Shares move at every tick and each write reaches every open leaderboard, so between two
      // tiers the value is saved in steps of 10%.
      const step = code === "da-mai-departe" && before && tierFor(value, thresholds) === before.tier ? before.value * 0.1 : 0;
      const news = before ? value > before.value + step || (eligible && !before.eligible && code !== "og-clipper") : value > 0;
      return news ? [{ clipper_id: id, code, value, eligible }] : [];
    });
  });
  // Most simulator ticks end here, without a write.
  if (!changes.length) return [];
  return rows(await db.rpc("save_achievements", { p_rows: changes, p_seen: seen }));
}

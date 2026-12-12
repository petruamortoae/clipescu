import { lastTierDate } from "@/lib/achievements/tiers";
import { isSuspicious } from "@/lib/score/results";
import { createAdminClient } from "@/lib/supabase/admin";

const LEVELS = ["Bronz", "Argint", "Aur", "Platina"];
/** Bronz is 0. Levels are written by lib/points, one row per campaign. */
export const levelRank = (level: string) => Math.max(0, LEVELS.indexOf(level));

export type ClipperSummary = {
  id: string;
  name: string;
  level: string;
  /** Average of all scored clips. Null without any. */
  score: number | null;
  views: number;
  clips: number;
  /** Share of clips approved on the first try. */
  firstPass: number | null;
  /** Highest tier first. */
  achievements: { code: string; tier: number; unlockedAt: string | null }[];
};

/**
 * Reputation over all campaigns (shared PRD, section 23.4). Companies cannot read other
 * campaigns' clips, so this uses the service role and returns only totals: pass ids of
 * clippers the caller is allowed to see.
 */
export async function clipperSummaries(ids: string[]): Promise<ClipperSummary[]> {
  if (ids.length === 0) return [];
  const db = createAdminClient();
  const [profiles, stats, unlocked, clips] = await Promise.all([
    db.from("profiles").select("id, display_name").in("id", ids),
    db.from("clipper_stats").select("clipper_id, level").in("clipper_id", ids),
    db
      .from("clipper_achievements")
      .select("clipper_id, achievement_code, tier, tier_dates")
      .gte("tier", 0)
      .in("clipper_id", ids),
    db
      .from("submissions")
      .select(
        "clipper_id, status, first_pass, scores(total), submission_metrics(views, likes, comments, shares)",
      )
      .in("clipper_id", ids)
      .order("captured_at", { referencedTable: "submission_metrics", ascending: false })
      .limit(2, { referencedTable: "submission_metrics" }),
  ]);
  for (const { error } of [profiles, stats, unlocked, clips]) {
    if (error) throw new Error(error.message);
  }

  return profiles.data!.map(({ id, display_name: name }) => {
    const own = clips.data!.filter((clip) => clip.clipper_id === id);
    const valid = own.filter(({ status }) => status === "approved" || status === "posted");
    const reviewed = own.filter(({ first_pass }) => first_pass !== null);
    const scores = valid.flatMap((clip) => (clip.scores?.total == null ? [] : Number(clip.scores.total)));
    return {
      id,
      name,
      level: stats
        .data!.filter((row) => row.clipper_id === id)
        .reduce((best, row) => (levelRank(row.level) > levelRank(best) ? row.level : best), "Bronz"),
      score: scores.length ? scores.reduce((sum, total) => sum + total, 0) / scores.length : null,
      views: valid.reduce(
        (sum, { submission_metrics: readings }) =>
          sum + (isSuspicious(readings) ? 0 : (readings[0]?.views ?? 0)),
        0,
      ),
      clips: valid.length,
      firstPass: reviewed.length
        ? reviewed.filter(({ first_pass }) => first_pass).length / reviewed.length
        : null,
      achievements: unlocked
        .data!.filter((row) => row.clipper_id === id)
        .map((row) => ({ code: row.achievement_code, tier: row.tier, unlockedAt: lastTierDate(row) }))
        .sort((a, b) => b.tier - a.tier || a.code.localeCompare(b.code)),
    };
  });
}

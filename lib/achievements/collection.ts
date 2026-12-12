import { rows } from "../points/activity";
import type { createClient } from "../supabase/server";
import { isTrophy, type Category, type TrophyCode } from "./catalogue";

type Client = Awaited<ReturnType<typeof createClient>>;

/** One of the 14 slots of a clipper. */
export type Trophy = {
  code: TrophyCode; category: Category; title: string; indicator: string; thresholds: number[];
  /** What opens a special trophy. Null for the others. */
  entry: string | null;
  eligible: boolean; value: number; tier: number;
  dates: Record<string, string>;
  /** Share of clippers who reached each tier, 0 to 1. */
  rarity: number[];
};

export async function collectionFor(db: Client, clipperId: string): Promise<Trophy[]> {
  const [catalogue, own, rarity] = await Promise.all([
    db.from("achievements").select("code, category, title, indicator, thresholds, has_entry_condition, entry_text").order("sort"),
    db.from("clipper_achievements").select("achievement_code, eligible, value, tier, tier_dates").eq("clipper_id", clipperId),
    db.rpc("achievement_rarity"),
  ]);
  const held = new Map(rows(own).map((row) => [row.achievement_code, row]));
  return rows(catalogue).flatMap((one) => {
    if (!isTrophy(one.code)) return [];
    const mine = held.get(one.code);
    return [{
      code: one.code, category: one.category as Category, title: one.title, indicator: one.indicator,
      thresholds: one.thresholds, entry: one.has_entry_condition ? one.entry_text : null,
      eligible: mine ? mine.eligible : !one.has_entry_condition,
      value: mine?.value ?? 0, tier: mine?.tier ?? -1,
      dates: (mine?.tier_dates ?? {}) as Record<string, string>,
      rarity: one.thresholds.map((_, tier) =>
        rows(rarity).find((row) => row.code === one.code && row.tier === tier)?.share ?? 0),
    }];
  });
}

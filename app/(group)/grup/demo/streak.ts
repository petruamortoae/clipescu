import { every, type Admin } from "@/lib/points/activity";
import { dayString, streakMultiplier } from "@/lib/points/rules";
import { settlementFor } from "@/lib/points/settle";
import { createAdminClient } from "@/lib/supabase/admin";

export const STALE_DEMO =
  "Datele demo sunt din altă zi. Apasă „Resetează datele demo” înainte, ca seria de zile să se vadă.";

/**
 * The seeded streaks are dated from the moment the demo was loaded, so they end on that day.
 * True when nobody has a streak with a bonus that ends on `day`: closing it shows no bonus.
 */
export async function noStreakEnds(day: string, db: Admin = createAdminClient()) {
  // Four days back cover the three calendar days a bonus needs, in any time zone.
  const since = new Date(Date.now() - 4 * 24 * 3600_000).toISOString();
  const posts = await every((from, to) =>
    db.from("submissions").select("clipper_id, posted_at").eq("status", "posted")
      .gte("posted_at", since).order("id").range(from, to));
  const postingDays = new Map<string, Set<string>>();
  for (const { clipper_id, posted_at } of posts) {
    const own = postingDays.get(clipper_id) ?? new Set<string>();
    postingDays.set(clipper_id, own.add(dayString(posted_at!)));
  }
  // Counted as the settlement counts it.
  return ![...postingDays].some(([id, days]) =>
    streakMultiplier(settlementFor(id, day, days, []).streak_length) > 1);
}

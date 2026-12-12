import type { Tables } from "@/types/database";

/** When the clipper reached the tier held now. `tier_dates` is {"0": "<ISO date>", ...}. */
export function lastTierDate({ tier, tier_dates }: Pick<Tables<"clipper_achievements">, "tier" | "tier_dates">) {
  const dates = tier_dates as Record<string, string | undefined> | null;
  return dates?.[tier] ?? null;
}

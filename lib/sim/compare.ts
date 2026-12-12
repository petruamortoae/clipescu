import type { Tables } from "@/types/database";

export type Entry = Pick<Tables<"clipper_stats">, "clipper_id" | "display_name" | "level" |
  "verified_views" | "points" | "superfan_score" | "final_rank">;

type Placed = Pick<Entry, "clipper_id" | "points" | "verified_views" | "final_rank">;

/** After the end the places are fixed, also when a late mission or streak bonus adds points. */
export function compareEntries(a: Placed, b: Placed) {
  return (a.final_rank ?? Number.MAX_SAFE_INTEGER) - (b.final_rank ?? Number.MAX_SAFE_INTEGER) || b.points - a.points || b.verified_views - a.verified_views || a.clipper_id.localeCompare(b.clipper_id);
}

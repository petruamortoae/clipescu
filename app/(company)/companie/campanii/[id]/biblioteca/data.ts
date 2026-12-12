import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/types/database";

export type LibraryClip = Pick<
  Tables<"library_clips">,
  | "id" | "origin" | "status" | "prompt" | "start_s" | "end_s" | "segments" | "title" | "hook_text"
  | "pick_reason" | "path_captioned" | "path_clean" | "thumbnail_path"
>;

/** The clips of a campaign, also those still being cut. Failed ones have nothing to show. */
export async function loadLibrary(
  supabase: SupabaseClient<Database>,
  campaignId: string,
): Promise<LibraryClip[]> {
  const { data, error } = await supabase
    .from("library_clips")
    .select(
      "id, origin, status, prompt, start_s, end_s, segments, title, hook_text, pick_reason, path_captioned, path_clean, thumbnail_path",
    )
    .eq("campaign_id", campaignId)
    .neq("status", "failed")
    .order("created_at", { ascending: false })
    .order("start_s");
  if (error) throw new Error(error.message);
  return data;
}

/**
 * True for an ended campaign whose end stopped halfway. The final ranks are written last and
 * together (lib/achievements/finalize.ts), so clippers on the board with no rank at all mean
 * that the bonus, the ranks or the trophies are still missing. A campaign with nobody on the
 * board has nothing left to finish. A failed read counts as unfinished: the end is safe to repeat.
 */
export async function endUnfinished(supabase: SupabaseClient<Database>, campaignId: string): Promise<boolean> {
  const stats = () => supabase.from("clipper_stats").select("clipper_id", { count: "exact", head: true })
    .eq("campaign_id", campaignId);
  const [ranked, all] = await Promise.all([stats().not("final_rank", "is", null), stats()]);
  if (ranked.error || all.error) return true;
  return !ranked.count && !!all.count;
}

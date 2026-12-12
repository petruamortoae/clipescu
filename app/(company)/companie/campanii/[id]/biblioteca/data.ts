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

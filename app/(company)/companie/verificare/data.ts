import type { createClient } from "@/lib/supabase/server";
import { parseVerdict, type VerdictRow } from "@/lib/review/rules";
import type { Enums } from "@/types/database";
import { clipperNames } from "../_lib/names";

/** The page can stay open for the whole event. */
const URL_SECONDS = 12 * 3600;

export type QueueItem = {
  id: string;
  campaign: string;
  clipper: string;
  clipperId: string;
  platform: Enums<"platform_t">;
  /** UGC: filmed by the clipper, not cut from the material. */
  original: boolean;
  caption: string | null;
  appealed: boolean;
  createdAt: string;
  verdict: VerdictRow[];
  videoUrl: string | null;
  posterUrl: string | null;
};

/**
 * Submissions that wait for a person, oldest first. Contested ones are here too: the
 * clipper's page moves them to human_review. RLS limits a company to its campaigns.
 */
export async function loadQueue(
  supabase: Awaited<ReturnType<typeof createClient>>,
): Promise<QueueItem[]> {
  const { data, error } = await supabase
    .from("submissions")
    .select(
      `id, campaign_id, clipper_id, platform, caption, appealed, created_at, verdict, storage_path, is_original,
       campaigns(title), library_clips(thumbnail_path)`,
    )
    .eq("status", "human_review")
    .order("created_at")
    .limit(50);
  if (error) throw new Error(error.message);
  if (data.length === 0) return [];

  // The clipper wrote the path: it must point into their own folder.
  const path = (row: (typeof data)[number]) =>
    row.storage_path?.startsWith(`${row.campaign_id}/${row.clipper_id}/`) ? row.storage_path : null;
  const paths = data.flatMap((row) => path(row) ?? []);
  const [names, signed] = await Promise.all([
    clipperNames(data.map((row) => row.clipper_id)),
    paths.length
      ? supabase.storage.from("submissions").createSignedUrls(paths, URL_SECONDS)
      : { data: [] },
  ]);

  return data.map((row) => ({
    id: row.id,
    campaign: row.campaigns.title,
    clipper: names.get(row.clipper_id) ?? "Clipper",
    clipperId: row.clipper_id,
    platform: row.platform,
    original: row.is_original,
    caption: row.caption,
    appealed: row.appealed,
    createdAt: row.created_at ?? "",
    verdict: parseVerdict(row.verdict),
    videoUrl: signed.data?.find((file) => file.path && file.path === path(row))?.signedUrl ?? null,
    posterUrl: row.library_clips?.thumbnail_path
      ? supabase.storage.from("clips").getPublicUrl(row.library_clips.thumbnail_path).data.publicUrl
      : null,
  }));
}

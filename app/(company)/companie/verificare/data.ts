import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import { parseVerdict, type VerdictRow } from "@/lib/review/rules";
import type { Enums } from "@/types/database";

/** The page can stay open for the whole event. */
const URL_SECONDS = 12 * 3600;

export type QueueItem = {
  id: string;
  campaign: string;
  clipper: string;
  platform: Enums<"platform_t">;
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
      `id, campaign_id, clipper_id, platform, caption, appealed, created_at, verdict, storage_path,
       campaigns(title), library_clips(thumbnail_path)`,
    )
    .eq("status", "human_review")
    .order("created_at")
    .limit(50);
  if (error) throw new Error(error.message);
  if (data.length === 0) return [];

  // Companies cannot read profiles. Only the names of the clippers above are needed.
  const ids = [...new Set(data.map((row) => row.clipper_id))];
  // The clipper wrote the path: it must point into their own folder.
  const path = (row: (typeof data)[number]) =>
    row.storage_path?.startsWith(`${row.campaign_id}/${row.clipper_id}/`) ? row.storage_path : null;
  const paths = data.flatMap((row) => path(row) ?? []);
  const [profiles, signed] = await Promise.all([
    createAdminClient().from("profiles").select("id, display_name").in("id", ids),
    paths.length
      ? supabase.storage.from("submissions").createSignedUrls(paths, URL_SECONDS)
      : { data: [] },
  ]);

  return data.map((row) => ({
    id: row.id,
    campaign: row.campaigns.title,
    clipper: profiles.data?.find(({ id }) => id === row.clipper_id)?.display_name ?? "Clipper",
    platform: row.platform,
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

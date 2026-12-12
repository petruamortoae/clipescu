"use server";

import { z } from "zod";
import { getCampaigns, usualClip, type Usual } from "@/lib/analytics/aggregate";
import { parseVerdict, type VerdictRow } from "@/lib/review/rules";
import { companyScope, requireStaff } from "./access";

export type ClipDetail = {
  title: string;
  platform: string;
  moment: string | null;
  hook: string | null;
  seconds: number | null;
  suspicious: boolean;
  resultLabel: string;
  verdict: VerdictRow[] | null;
  videoUrl: string | null;
  posterUrl: string | null;
  /** Percent still watching at each second. */
  retention: number[];
  own: Usual;
  usual: Usual;
  comments: { id: string; body: string; sentiment: string | null }[];
};

/** Section 22.4 C: one clip next to the usual clip of the same artist. */
export async function loadClipDetail(input: string): Promise<ClipDetail | null> {
  const id = z.uuid().parse(input);
  const { supabase, profile } = await requireStaff();
  const [{ data: row }, campaigns] = await Promise.all([
    supabase
      .from("submissions")
      .select(
        `campaign_id, clipper_id, storage_path, verdict,
         library_clips(path_captioned, thumbnail_path), submission_audience(retention),
         comment_samples(id, body, sentiment)`,
      )
      .eq("id", id)
      .limit(6, { referencedTable: "comment_samples" })
      .maybeSingle(),
    getCampaigns(supabase, companyScope(profile)),
  ]);
  const campaign = campaigns.find((one) => one.id === row?.campaign_id);
  const clip = campaign?.clips.find((one) => one.id === id);
  if (!row || !campaign || !clip) return null;

  const artistClips = campaigns
    .filter((one) => one.artist_slug === campaign.artist_slug && one.company_id === campaign.company_id)
    .flatMap((one) => one.clips)
    .filter((one) => !one.suspicious);

  const publicUrl = (path?: string | null) =>
    path ? supabase.storage.from("clips").getPublicUrl(path).data.publicUrl : null;
  // The clipper wrote this path: it must point into their own folder.
  const own = row.storage_path?.startsWith(`${row.campaign_id}/${row.clipper_id}/`)
    ? (await supabase.storage.from("submissions").createSignedUrl(row.storage_path, 3600)).data
    : null;
  const retention = row.submission_audience?.retention;

  return {
    title: clip.title,
    platform: clip.platform,
    moment: clip.moment,
    hook: clip.hook,
    seconds: clip.seconds,
    suspicious: clip.suspicious,
    resultLabel: campaign.result_label,
    verdict: row.verdict ? parseVerdict(row.verdict) : null,
    videoUrl: own?.signedUrl ?? publicUrl(row.library_clips?.path_captioned),
    posterUrl: publicUrl(row.library_clips?.thumbnail_path),
    retention: Array.isArray(retention) ? retention.map(Number) : [],
    own: usualClip([clip]),
    usual: usualClip(artistClips),
    comments: row.comment_samples,
  };
}

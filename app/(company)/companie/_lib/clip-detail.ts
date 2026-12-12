"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getCampaigns, median, usualClip, type ClipStats, type Usual } from "@/lib/analytics/aggregate";
import { cityName } from "@/lib/analytics/cities";
import { rows } from "@/lib/points/activity";
import { recomputeBatch } from "@/lib/points/batch";
import { parseVerdict, type VerdictRow } from "@/lib/review/rules";
import { computeScoresForCampaign } from "@/lib/score";
import { createAdminClient } from "@/lib/supabase/admin";
import { companyScope, requireStaff } from "./access";

const PARTS = ["age", "gender", "cities", "traffic"] as const;
export type AudiencePart = (typeof PARTS)[number];
const TOP_CITIES = 3;

/** The shares of one part of the audience, with the city list in the same shape as the rest. */
function sharesOf(clip: ClipStats, part: AudiencePart): Record<string, number> {
  const value = clip.audience?.[part];
  if (Array.isArray(value)) {
    const cities = value as { name: string; share: number }[];
    return Object.fromEntries(cities.map(({ name, share }) => [cityName(name), share]));
  }
  return value && typeof value === "object" ? (value as Record<string, number>) : {};
}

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
  /** Who watched: the share of this clip next to the usual one of the artist. */
  audience: { part: AudiencePart; key: string; own: number; usual: number | null }[];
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
    .flatMap((one) =>
      // Streams and tickets do not compare.
      one.result_label === campaign.result_label
        ? one.clips
        : one.clips.map((other) => ({ ...other, estimated: null })),
    )
    .filter((one) => !one.suspicious);
  const audience = PARTS.flatMap((part) => {
    const shares = Object.entries(sharesOf(clip, part)).sort((a, b) =>
      part === "age" ? a[0].localeCompare(b[0]) : b[1] - a[1],
    );
    return shares.slice(0, part === "cities" ? TOP_CITIES : undefined).map(([key, value]) => ({
      part, key, own: value,
      usual: median(artistClips.map((one) => sharesOf(one, part)[key] ?? null)),
    }));
  });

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
    audience,
    own: usualClip([clip]),
    usual: usualClip(artistClips),
    comments: row.comment_samples,
  };
}

/** Section 16: somebody from the company checked the views, so the clip is paid again. */
export async function clearFlag(input: string): Promise<{ error?: string }> {
  const id = z.uuid().parse(input);
  const { supabase, profile } = await requireStaff();
  const campaigns = await getCampaigns(supabase, companyScope(profile));
  const campaign = campaigns.find(({ clips }) => clips.some((clip) => clip.id === id));
  const clip = campaign?.clips.find((one) => one.id === id);
  if (!campaign || !clip) return { error: "Nu am găsit clipul." };

  const admin = createAdminClient();
  const { error } = await admin
    .from("submissions").update({ flag_cleared_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: "Nu am putut debloca plata. Încearcă din nou." };
  try {
    const changed = [{ clipper_id: clip.clipperId, campaign_id: campaign.id }];
    // The best clip sets the scale, so every score can move, and with it everybody's average.
    // The scores of a finished campaign are final: there only the payment changes.
    if (campaign.status !== "ended") {
      await computeScoresForCampaign(campaign.id);
      changed.push(...rows(await admin
        .from("clipper_stats").select("clipper_id, campaign_id").eq("campaign_id", campaign.id)));
    }
    await recomputeBatch(admin, changed);
  } catch (failure) {
    console.error(failure);
    return { error: "Plata e deblocată, dar câștigul nu s-a recalculat. Apasă încă o dată." };
  }
  revalidatePath("/companie", "layout");
  return {};
}

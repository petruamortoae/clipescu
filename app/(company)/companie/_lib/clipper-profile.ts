"use server";

import { z } from "zod";
import { getCampaigns } from "@/lib/analytics/aggregate";
import { companyScope, requireStaff } from "./access";
import { clipperSummaries, type ClipperSummary } from "./clippers";

export type ClipperProfile = ClipperSummary & {
  /** Best three clips in the campaigns of the caller. */
  best: { id: string; title: string; platform: string; campaign: string; views: number; score: number }[];
};

/** P5.5. A company sees only clippers that applied to, joined or posted in its campaigns. */
export async function loadClipperProfile(input: string): Promise<ClipperProfile | null> {
  const id = z.uuid().parse(input);
  const { supabase, profile } = await requireStaff();
  const campaigns = await getCampaigns(supabase, companyScope(profile));
  const ids = campaigns.map((campaign) => campaign.id);
  const [member, submission] = await Promise.all([
    supabase.from("campaign_members").select("clipper_id").eq("clipper_id", id).in("campaign_id", ids).limit(1),
    supabase.from("submissions").select("id").eq("clipper_id", id).in("campaign_id", ids).limit(1),
  ]);
  if (!member.data?.length && !submission.data?.length) return null;

  const [summary] = await clipperSummaries([id]);
  if (!summary) return null;
  const best = campaigns
    .flatMap((campaign) =>
      campaign.clips
        .filter((clip) => clip.clipperId === id && clip.score !== null && !clip.suspicious)
        .map((clip) => ({
          id: clip.id,
          title: clip.title,
          platform: clip.platform,
          campaign: campaign.title,
          views: clip.views,
          score: clip.score!,
        })),
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  return { ...summary, best };
}

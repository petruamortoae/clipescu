"use server";

import { z } from "zod";
import { requireCampaign, requireStaff } from "../../../_lib/access";
import { campaignSchema, type CampaignInput } from "./schema";

type Result = { error: string | null };

const statusSchema = z.object({ clipId: z.uuid(), status: z.enum(["approved", "hidden"]) });

/** "Aprobă" and "Ascunde" (P2.1). RLS lets a company change only its own clips. */
export async function setClipStatus(input: z.infer<typeof statusSchema>): Promise<Result> {
  const { clipId, status } = statusSchema.parse(input);
  const { supabase } = await requireStaff();
  const { data, error } = await supabase
    .from("library_clips")
    .update({ status })
    .eq("id", clipId)
    // Never a clip without a video.
    .in("status", ["ready", "approved", "hidden"])
    .select("id");
  return { error: error || data.length === 0 ? "Nu am putut salva. Încearcă din nou." : null };
}

/** "Aprobă toate": the clips nobody decided on. Hidden ones stay hidden. */
export async function approveAll(input: string): Promise<Result> {
  const { supabase, campaign } = await requireCampaign(z.uuid().parse(input));
  const { error } = await supabase
    .from("library_clips")
    .update({ status: "approved" })
    .eq("campaign_id", campaign.id)
    .eq("status", "ready");
  return { error: error ? "Nu am putut aproba clipurile. Încearcă din nou." : null };
}

/** Saves the campaign's reward settings (P2.5) and, with `launch`, makes it live (P2.2). */
export async function saveCampaign(input: CampaignInput): Promise<Result> {
  const parsed = campaignSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { campaignId, points, requiresApproval, allowsOriginal, launch } = parsed.data;
  const { supabase, campaign } = await requireCampaign(campaignId);
  if (campaign.status === "ended") return { error: "Campania s-a încheiat." };

  // Already live: a second click, or a colleague. The settings are still saved.
  const goesLive = launch && campaign.status !== "live";
  // With original clips allowed, the clippers have something to do without a library.
  if ((goesLive || campaign.status === "live") && !allowsOriginal) {
    const { count, error } = await supabase
      .from("library_clips")
      .select("id", { count: "exact", head: true })
      .eq("campaign_id", campaign.id)
      .eq("status", "approved");
    if (error) return { error: "Nu am putut salva campania. Încearcă din nou." };
    if (!count) {
      return {
        error: goesLive
          ? "Aprobă cel puțin un clip înainte de lansare."
          : "Aprobă cel puțin un clip înainte să oprești conținutul original.",
      };
    }
  }

  const { data, error } = await supabase
    .from("campaigns")
    .update({
      campaign_points: points,
      requires_approval: requiresApproval,
      allows_original: allowsOriginal,
      ...(goesLive && { status: "live" as const }),
    })
    .eq("id", campaign.id)
    .eq("status", campaign.status)
    .select("id");
  return { error: error || data.length === 0 ? "Nu am putut salva campania. Încearcă din nou." : null };
}

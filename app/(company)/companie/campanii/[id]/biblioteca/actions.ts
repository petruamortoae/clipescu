"use server";

import { z } from "zod";
import { finalizeCampaign } from "@/lib/achievements/finalize";
import { ensureDefaultMissions } from "@/lib/missions/defaults";
import { createAdminClient } from "@/lib/supabase/admin";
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

  // A live campaign always has its missions, also one launched before they were added on
  // creation. Service role: requireCampaign checked the owner, and a company only reads them.
  if (goesLive || campaign.status === "live") {
    const missions = await ensureDefaultMissions(createAdminClient(), campaign.id);
    if (missions.error) {
      console.error("saveCampaign missions failed:", missions.error);
      return { error: "Nu am putut pregăti misiunile campaniei. Încearcă din nou." };
    }
  }
  // The campaign starts when it goes live, unless a start date is already set.
  let startsAt: string | null = null;
  if (goesLive) {
    const dates = await supabase.from("campaigns").select("starts_at").eq("id", campaign.id).maybeSingle();
    if (dates.error) return { error: "Nu am putut salva campania. Încearcă din nou." };
    startsAt = dates.data?.starts_at ?? new Date().toISOString();
  }

  const { data, error } = await supabase
    .from("campaigns")
    .update({
      campaign_points: points,
      requires_approval: requiresApproval,
      allows_original: allowsOriginal,
      ...(goesLive && { status: "live" as const, starts_at: startsAt }),
    })
    .eq("id", campaign.id)
    .eq("status", campaign.status)
    .select("id");
  return { error: error || data.length === 0 ? "Nu am putut salva campania. Încearcă din nou." : null };
}

/**
 * "Încheie campania": the impact bonus, the final ranks and the trophies (shared PRD, sections
 * 26.2 and 27.4), for a live campaign of the caller's own company. Safe to repeat: a run that
 * stopped halfway is finished by the next click.
 */
export async function endCampaign(input: string): Promise<Result> {
  const id = z.uuid().safeParse(input);
  if (!id.success) return { error: "Campania nu există." };
  // The owner is checked here: finalizeCampaign works with the service role.
  const { campaign } = await requireCampaign(id.data);
  if (campaign.status === "draft") return { error: "Campania nu a fost lansată." };
  try {
    await finalizeCampaign(campaign.id);
  } catch (error) {
    console.error("endCampaign failed:", error);
    return { error: "Campania nu s-a încheiat până la capăt. Apasă încă o dată." };
  }
  // The end date is the real one: clippers see no days left on a campaign that is over.
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { error } = await admin
    .from("campaigns")
    .update({ ends_at: now })
    .eq("id", campaign.id)
    .eq("status", "ended")
    .or(`ends_at.is.null,ends_at.gt."${now}"`);
  if (error) console.error("endCampaign end date failed:", error);
  return { error: null };
}

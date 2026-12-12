"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { companyScope, requireStaff } from "../../_lib/access";

const RUNNING = ["queued", "running"] as const;

/** "Regenerează": the worker labels new comments and writes the brief again. */
export async function regenerateBrief(input: string): Promise<{ error: string | null }> {
  const slug = z.string().min(1).max(80).parse(input);
  const failed = { error: "Nu am putut porni brief-ul. Încearcă din nou." };
  const { supabase, profile } = await requireStaff();
  let campaigns = supabase.from("campaigns").select("company_id").eq("artist_slug", slug).limit(1);
  const company = companyScope(profile);
  if (company) campaigns = campaigns.eq("company_id", company);
  const { data: campaign } = await campaigns.maybeSingle();
  if (!campaign) return failed;

  const payload = { artist_slug: slug, company_id: campaign.company_id };
  // Service role from here: the campaign above proves the company, and users cannot queue jobs.
  const admin = createAdminClient();
  const { data: open } = await admin
    .from("jobs")
    .select("id")
    .eq("type", "analyze_comments")
    .contains("payload", payload)
    .in("status", RUNNING)
    .limit(1);
  if (open?.length) return { error: null };
  const { error } = await admin.from("jobs").insert({ type: "analyze_comments", payload });
  return error ? failed : { error: null };
}

const inviteSchema = z.object({
  slug: z.string().min(1).max(80),
  platform: z.enum(["tiktok", "instagram", "youtube"]),
  handle: z.string().min(1).max(100),
  campaignId: z.uuid(),
});

/** What the client needs to build the link to send: the public join code, nothing about the fan. */
export type InvitedCampaign = { code: string; title: string };
type InviteResult = { error: string; campaign?: never } | { error: null; campaign: InvitedCampaign | null };

/**
 * P4.14: records that a fan was invited and returns the campaign whose join link the team sends.
 * Nothing is sent from here.
 */
export async function inviteFan(input: z.infer<typeof inviteSchema>): Promise<InviteResult> {
  const { slug, platform, handle, campaignId } = inviteSchema.parse(input);
  const failed = { error: "Nu am putut salva invitația. Încearcă din nou." };
  const { supabase, profile } = await requireStaff();

  // Live campaigns are public to read, so the company is checked here.
  let campaigns = supabase
    .from("campaigns")
    .select("code, title")
    .eq("id", campaignId)
    .eq("artist_slug", slug)
    .eq("status", "live");
  const company = companyScope(profile);
  if (company) campaigns = campaigns.eq("company_id", company);
  // RLS: a company reads only the comments under its own clips.
  const [campaign, comment] = await Promise.all([
    campaigns.maybeSingle(),
    supabase
      .from("comment_samples")
      .select("id, submissions!inner(campaigns!inner(artist_slug))")
      .eq("submissions.campaigns.artist_slug", slug)
      .eq("platform", platform)
      .eq("author_handle", handle)
      .limit(1),
  ]);
  if (campaign.error || comment.error) return failed;
  if (!campaign.data) return { error: "Campania nu mai e activă." };
  if (comment.data.length === 0) return failed;

  const { error } = await createAdminClient().from("fan_invites").insert({
    artist_slug: slug,
    platform,
    handle,
    campaign_id: campaignId,
    invited_by: profile.id,
  });
  if (!error) return { error: null, campaign: campaign.data };
  if (error.code !== "23505") return failed;
  // Already invited: a second click or a colleague, or another company of the same artist.
  const { data: own } = await supabase
    .from("fan_invites")
    .select("campaigns(code, title, status)")
    .eq("artist_slug", slug)
    .eq("platform", platform)
    .eq("handle", handle)
    .maybeSingle();
  if (!own) return { error: "Altă companie a invitat deja fanul pentru acest artist." };
  // The link of the first invite: the fan was invited to that campaign, not to the one picked now.
  const first = own.campaigns;
  const open = first && (first.status === "live" || first.status === "ended");
  return { error: null, campaign: open ? { code: first.code, title: first.title } : null };
}

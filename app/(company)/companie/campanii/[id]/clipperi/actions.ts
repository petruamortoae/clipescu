"use server";

import { z } from "zod";
import { eventId } from "@/lib/points/events";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireCampaign } from "../../../_lib/access";

const inputSchema = z.object({
  campaignId: z.uuid(),
  clipperId: z.uuid(),
  from: z.enum(["requested", "accepted", "rejected"]),
  to: z.enum(["requested", "accepted", "rejected"]),
});
export type MemberChange = z.infer<typeof inputSchema>;

/** P5.4: "Acceptă", "Respinge", and "Anulează" right after one of them. */
export async function setMemberStatus(input: MemberChange): Promise<{ error: string | null }> {
  const { campaignId, clipperId, from, to } = inputSchema.parse(input);
  const { campaign } = await requireCampaign(campaignId);
  // Service role: requireCampaign checked the owner, and a company only reads this table.
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("campaign_members")
    .update({ status: to, decided_at: to === "requested" ? null : new Date().toISOString() })
    .eq("campaign_id", campaignId)
    .eq("clipper_id", clipperId)
    .eq("status", from)
    .select("clipper_id");
  if (error) return { error: "Nu am putut salva. Încearcă din nou." };
  // A colleague was faster.
  if (!data.length) return { error: "Cererea a primit deja un răspuns." };

  // Section 25.4: the clipper hears about it on any page, also later. The answer is already
  // saved, so a failure here only costs the announcement.
  const events = admin.from("clipper_events");
  const id = eventId("event:accepted:" + campaignId + ":" + clipperId);
  const { error: failure } = to === "accepted"
    ? await events.upsert({
        id, clipper_id: clipperId, kind: "accepted", payload: { campaign_id: campaignId, title: campaign.title },
      }, { ignoreDuplicates: true })
    // Taken back: not announced any more, and a later acceptance is announced again.
    : await events.delete().eq("id", id);
  if (failure) console.error(failure);
  return { error: null };
}

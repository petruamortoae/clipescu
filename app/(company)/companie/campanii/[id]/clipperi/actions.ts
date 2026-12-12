"use server";

import { z } from "zod";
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
  const { supabase } = await requireCampaign(campaignId);
  const { data, error } = await supabase
    .from("campaign_members")
    .update({ status: to, decided_at: to === "requested" ? null : new Date().toISOString() })
    .eq("campaign_id", campaignId)
    .eq("clipper_id", clipperId)
    .eq("status", from)
    .select("clipper_id");
  if (error) return { error: "Nu am putut salva. Încearcă din nou." };
  // A colleague was faster.
  return { error: data.length ? null : "Cererea a primit deja un răspuns." };
}

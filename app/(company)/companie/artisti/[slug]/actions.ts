"use server";

import { z } from "zod";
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
  const { data: open } = await supabase
    .from("jobs")
    .select("id")
    .eq("type", "analyze_comments")
    .contains("payload", payload)
    .in("status", RUNNING)
    .limit(1);
  if (open?.length) return { error: null };
  const { error } = await supabase.from("jobs").insert({ type: "analyze_comments", payload });
  return error ? failed : { error: null };
}

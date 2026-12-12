import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { z } from "zod";
import { homeForRole } from "@/lib/supabase/roles";
import { createClient } from "@/lib/supabase/server";

/**
 * The signed-in company user or group admin. Anybody else is sent away.
 * proxy.ts guards the pages too, but server actions can be called directly.
 */
export const requireStaff = cache(async () => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, display_name, company_id")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (!profile) redirect("/login");
  if (profile.role === "clipper") redirect(homeForRole(profile.role));
  return { supabase, profile };
});

/** The company a page is limited to. Null for the group admin, who sees all of them. */
export function companyScope(profile: { role: string; company_id: string | null }): string | null {
  if (profile.role === "group_admin") return null;
  if (!profile.company_id) throw new Error("Company user without a company");
  return profile.company_id;
}

/**
 * One campaign of the caller's own company (any campaign for the group admin).
 * RLS is not enough here: live campaigns of other companies are public to read.
 */
export const requireCampaign = cache(async (id: string) => {
  const { supabase, profile } = await requireStaff();
  if (!z.uuid().safeParse(id).success) notFound();
  const { data: campaign, error } = await supabase
    .from("campaigns")
    .select(
      "id, company_id, code, title, artist_name, status, campaign_points, requires_approval, allows_original, min_views_threshold",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!campaign) notFound();
  if (profile.role !== "group_admin" && campaign.company_id !== profile.company_id) notFound();
  return { supabase, profile, campaign };
});

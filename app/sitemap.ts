import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";
import { siteUrl as site } from "./site-url";

async function liveCampaigns() {
  try {
    const db = await createClient();
    const { data } = await db.from("campaigns").select("id, code").eq("status", "live").order("id");
    return data ?? [];
  } catch {
    // The fixed pages are still worth listing when the database cannot be read.
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const campaigns = await liveCampaigns();
  return [
    { url: site, changeFrequency: "daily", priority: 1 },
    { url: site + "/campanii", changeFrequency: "daily", priority: 0.9 },
    { url: site + "/regulament", changeFrequency: "monthly", priority: 0.6 },
    { url: site + "/inregistrare", changeFrequency: "yearly", priority: 0.5 },
    { url: site + "/login", changeFrequency: "yearly", priority: 0.3 },
    ...campaigns.flatMap(({ id, code }) => [
      { url: site + "/campanii/" + id, changeFrequency: "daily" as const, priority: 0.8 },
      { url: site + "/clasament/" + encodeURIComponent(code), changeFrequency: "hourly" as const, priority: 0.7 },
    ]),
  ];
}

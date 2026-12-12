import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getCampaigns, getMyMemberships, getViewer } from "../(clipper)/campanii/data";
import { leaderboardAwards, standings } from "../clasament/[code]/data";

type Client = Awaited<ReturnType<typeof createClient>>;

async function verifiedViews(db: Client) {
  // Each row already holds the latest verified total for one clipper in one campaign.
  let sum = 0;
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db.from("clipper_stats").select("verified_views")
      .order("campaign_id").order("clipper_id").range(offset, offset + 499);
    if (error) return null;
    sum += data.reduce((total, row) => total + row.verified_views, 0);
    if (data.length < 500) return sum;
  }
}

async function clipperCount() {
  // Profiles are private. Only request the count, never names, email addresses or IDs.
  const { count, error } = await createAdminClient().from("profiles")
    .select("id", { count: "exact", head: true }).eq("role", "clipper");
  return error ? null : count;
}

export async function landingData() {
  const db = await createClient();
  const [campaigns, viewer, clippers, views, rewards] = await Promise.all([
    getCampaigns(db).catch(() => null),
    getViewer(db).catch(() => null),
    clipperCount().catch(() => null),
    verifiedViews(db).catch(() => null),
    db.from("rewards").select("id, title, min_level, cost_points, company_id")
      .gt("stock", 0).order("cost_points"),
  ]);

  const live = campaigns ?? [];
  const featured = live.find((c) => c.code === "NOVA1") ?? live.find((c) => !c.requires_approval) ?? live.at(0);
  const cards = featured ? [featured, ...live.filter((c) => c.id !== featured.id)].slice(0, 3) : [];
  const [initial, memberships] = await Promise.all([
    featured ? standings(db, featured.id).catch(() => null) : null,
    getMyMemberships(db, viewer, cards).catch(() => ({} as Record<string, string>)),
  ]);

  const awards = initial?.length
    ? await leaderboardAwards(db, initial.map((row) => row.clipper_id)).catch(() => null)
    : null;

  return {
    numbers: { active: campaigns?.length ?? null, clippers, views },
    cards, featured, initial, memberships, awards,
    canParticipate: !viewer || viewer.role === "clipper",
    rewards: rewards.data?.filter((item) => !item.company_id || live.some((c) => c.company_id === item.company_id)) ?? [],
  };
}

export type Landing = Awaited<ReturnType<typeof landingData>>;

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, TablesInsert } from "@/types/database";

/**
 * The five missions every campaign starts with, the same set as the demo campaign NOVA1
 * (supabase/seed.sql). The codes are the ones `missionProgress` in ./update.ts knows.
 */
export const DEFAULT_MISSIONS = [
  { code: "first_clip", title: "Primul clip", description: "Ai primul clip aprobat în campanie.", target: 1, reward_points: 100 },
  { code: "own_angle", title: "Unghiul tău", description: "Ai aprobat un clip făcut din cererea ta.", target: 1, reward_points: 150 },
  { code: "three_week", title: "Trei într-o săptămână", description: "Ai 3 clipuri aprobate în 7 zile.", target: 3, reward_points: 200 },
  { code: "ten_k", title: "Zece mii", description: "Un clip trece de 10.000 de vizualizări verificate.", target: 10000, reward_points: 300 },
  { code: "top_ten", title: "În primii zece", description: "Ajungi în top 10 în clasamentul campaniei.", target: 1, reward_points: 250 },
] as const satisfies readonly Omit<TablesInsert<"missions">, "campaign_id">[];

/**
 * The demo campaigns of supabase/seed.sql. They keep the missions the seed gave them
 * (NOVA1 the five above, the others none), so the demo does not change shape when
 * its company saves the settings. The migration 20261213080200 skips the same ids.
 */
const SEEDED_CAMPAIGNS = "40000000-0000-4000-8000-";

export const isSeededCampaign = (campaignId: string) =>
  campaignId.toLowerCase().startsWith(SEEDED_CAMPAIGNS);

/** The default missions a campaign still needs, given the codes it has. None for a seeded one. */
export function missingDefaults(campaignId: string, have: Iterable<string>) {
  if (isSeededCampaign(campaignId)) return [];
  const codes = new Set(have);
  return DEFAULT_MISSIONS.filter(({ code }) => !codes.has(code));
}

/**
 * Gives a campaign the default missions it does not have yet. Safe to repeat.
 * A seeded demo campaign is left as it is.
 * Needs the service role client: a company only reads this table. Check the owner first.
 */
export async function ensureDefaultMissions(
  db: SupabaseClient<Database>,
  campaignId: string,
): Promise<{ error: string | null }> {
  if (isSeededCampaign(campaignId)) return { error: null };
  const existing = await db.from("missions").select("code").eq("campaign_id", campaignId);
  if (existing.error) return { error: existing.error.message };
  const missing = missingDefaults(campaignId, existing.data.map(({ code }) => code));
  if (!missing.length) return { error: null };
  const { error } = await db
    .from("missions")
    .insert(missing.map((mission) => ({ ...mission, campaign_id: campaignId })));
  // 23505: a colleague's click added them in the same moment.
  return { error: error && error.code !== "23505" ? error.message : null };
}

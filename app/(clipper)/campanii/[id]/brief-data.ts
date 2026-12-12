import "server-only";

import { clipperTips, type Tip } from "@/lib/analytics/tips";
import { getSession, rowId } from "../data";

/** campaign_tips is not in types/database.ts yet (migration 20261213090500). */
type TipsRpc = {
  rpc(
    fn: "campaign_tips",
    args: { p_campaign: string },
  ): PromiseLike<{ data: { title: string; body: string }[] | null; error: { message: string } | null }>;
};

/**
 * What works for the artist of this campaign, for a signed-in clipper. The database
 * function decides who may read and gives only the brief points; an error, a missing
 * brief or a missing migration all mean "no card".
 */
export async function getCampaignTips(campaignId: string): Promise<Tip[]> {
  if (!rowId.safeParse(campaignId).success) return [];
  const { db, viewer } = await getSession();
  if (viewer?.role !== "clipper") return [];
  try {
    const { data, error } = await (db as unknown as TipsRpc).rpc("campaign_tips", { p_campaign: campaignId });
    return error ? [] : clipperTips(data);
  } catch {
    return [];
  }
}

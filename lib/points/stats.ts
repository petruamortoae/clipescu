import { createAdminClient } from "../supabase/admin";
import { recomputeBatch } from "./batch";

/** Counts one clipper in one campaign again: view points, awards, missions, level. Safe to repeat. */
export async function recomputeStats(clipperId: string, campaignId: string): Promise<void> {
  await recomputeBatch(createAdminClient(), [{ clipper_id: clipperId, campaign_id: campaignId }]);
}

"use server";

import { z } from "zod";
import { recomputeStats } from "@/lib/points/stats";
import { requireClipper } from "./data";

// A manual database review does not run the worker hook. Only reconcile campaigns
// with an actual decision belonging to the authenticated clipper.
export async function syncReviews(campaignId: string | null) {
  const input = z.uuid().nullable().safeParse(campaignId);
  if (!input.success) return false;
  const { db, viewer } = await requireClipper();
  let query = db.from("submissions").select("campaign_id").eq("clipper_id", viewer.id)
    .in("status", ["approved", "posted", "rejected"]);
  if (input.data) query = query.eq("campaign_id", input.data);
  const { data, error } = await query;
  if (error) return false;
  for (const id of new Set(data.map((row) => row.campaign_id))) {
    await recomputeStats(viewer.id, id);
  }
  return true;
}

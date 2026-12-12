"use server";

import { z } from "zod";
import { every, rows } from "@/lib/points/activity";
import { eventId, missionEventId } from "@/lib/points/events";
import { dayString } from "@/lib/points/rules";
import { recomputeStats } from "@/lib/points/stats";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireClipper } from "./data";

// A manual database review does not run the worker hook. Only reconcile campaigns
// with an actual decision belonging to the authenticated clipper.
export async function syncReviews(campaignId: string | null) {
  const input = z.uuid().nullable().safeParse(campaignId);
  if (!input.success) return false;
  const { db, viewer } = await requireClipper();
  let data;
  try {
    data = await every((from, to) => {
      const query = db.from("submissions").select("campaign_id").eq("clipper_id", viewer.id)
        .in("status", ["approved", "posted", "rejected"]).order("id").range(from, to);
      return input.data ? query.eq("campaign_id", input.data) : query;
    });
  } catch {
    return false;
  }
  for (const id of new Set(data.map((row) => row.campaign_id))) {
    await recomputeStats(viewer.id, id);
  }
  return true;
}

/** Section 27.1: the points of a finished mission come when the clipper claims it, once. */
export async function claimMission(missionId: string): Promise<{ error: string | null }> {
  const input = z.uuid().safeParse(missionId);
  if (!input.success) return { error: "Misiunea nu există." };
  const { db, viewer } = await requireClipper();
  const [mission, progress] = await Promise.all([
    db.from("missions").select("id, code, title, campaign_id, reward_points").eq("id", input.data).maybeSingle(),
    db.from("mission_progress").select("completed_at").eq("clipper_id", viewer.id).eq("mission_id", input.data).maybeSingle(),
  ]);
  if (!mission.data?.campaign_id || !progress.data?.completed_at) return { error: "Misiunea nu e terminată încă." };
  const { id, code, title, campaign_id, reward_points: points } = mission.data;
  const admin = createAdminClient();
  try {
    const key = missionEventId(viewer.id, id);
    const added = rows(await admin.from("point_events").upsert({
      id: key, clipper_id: viewer.id, campaign_id, kind: "mission:" + code, points, day: dayString(new Date()),
    }, { ignoreDuplicates: true }).select("id"));
    if (added.length) {
      const { error } = await admin.from("clipper_events").upsert({
        id: eventId("event:" + key), clipper_id: viewer.id, kind: "points",
        payload: { source: "mission", mission: title, points, campaign_id },
      }, { ignoreDuplicates: true });
      if (error) throw error;
    }
    await recomputeStats(viewer.id, campaign_id);
    return { error: null };
  } catch (error) {
    console.error("claimMission failed:", error);
    return { error: "Nu am putut adăuga punctele. Apasă încă o dată." };
  }
}

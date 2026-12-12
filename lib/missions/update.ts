import type { Tables, TablesInsert } from "@/types/database";
import { activityFor, rankIn, rows, type Activity } from "../points/activity";
import { eventId } from "../points/events";
import { dayNumber } from "../points/rules";
import { createAdminClient } from "../supabase/admin";

export async function updateMissions(clipperId: string, campaignId: string, activity?: Activity,
  current?: { points: number; verified_views: number }) {
  const db = createAdminClient();
  const missions = rows(await db.from("missions").select("id, code, target, reward_points")
    .eq("campaign_id", campaignId));
  if (!missions.length) return;
  const clips = (activity ?? await activityFor(clipperId, db)).records
    .filter((clip) => clip.approved && clip.campaignId === campaignId);
  const [standings, credited, progress] = await Promise.all([
    db.from("clipper_stats").select("clipper_id, points, verified_views").eq("campaign_id", campaignId),
    db.from("point_events").select("id").eq("clipper_id", clipperId).eq("campaign_id", campaignId)
      .in("id", missions.map((m) => eventId(clipperId + ":mission:" + m.id))),
    db.from("mission_progress").select("mission_id, progress, completed_at").eq("clipper_id", clipperId)
      .in("mission_id", missions.map((m) => m.id)),
  ]);
  const plan = prepareMissions(clipperId, campaignId, clips, missions, rows(progress),
    new Set(rows(credited).map((event) => event.id)));
  const list = rows(standings);
  const position = current ?? list.find((s) => s.clipper_id === clipperId);
  const rank = position && clips.length ? rankIn(list, clipperId, {
    points: position.points + plan.bonus, verified_views: position.verified_views,
  }) : Infinity;
  const { changed, awards } = plan.finish(rank);
  if (changed.length) {
    const { error } = await db.from("mission_progress").upsert(changed);
    if (error) throw error;
  }
  if (awards.length) {
    const { error } = await db.from("point_events").upsert(awards, { ignoreDuplicates: true });
    if (error) throw error;
  }
}

type Mission = Pick<Tables<"missions">, "id" | "code" | "target" | "reward_points">;
type Progress = Pick<Tables<"mission_progress">, "mission_id" | "progress" | "completed_at">;
// Count newly earned non-ranking rewards before deciding who reached the top ten.
// A previous top-ten award stays earned, but a pending one cannot qualify itself.
export function prepareMissions(clipperId: string, campaignId: string, clips: Activity["records"],
  missions: Mission[], progress: Progress[], credited: Set<string>) {
  const ordinary = missionPlan(clipperId, campaignId, clips, Infinity,
    missions.filter((mission) => mission.code !== "top_ten"), progress);
  const bonus = ordinary.awards.reduce((sum, event) =>
    event.id && !credited.has(event.id) ? sum + event.points : sum, 0);
  return {
    bonus,
    finish(rank: number) {
      const ranked = missionPlan(clipperId, campaignId, clips, rank,
        missions.filter((mission) => mission.code === "top_ten"), progress);
      return {
        changed: [...ordinary.changed, ...ranked.changed],
        awards: [...ordinary.awards, ...ranked.awards],
      };
    },
  };
}

function missionPlan(clipperId: string, campaignId: string, clips: Activity["records"],
  rank: number, missions: Mission[], progress: Progress[]) {
  const previous = new Map(progress.map((row) => [row.mission_id, row]));
  const today = dayNumber(new Date());
  const values: Record<string, number> = {
    first_clip: clips.length,
    own_angle: clips.filter((clip) => clip.ownAngle).length,
    three_week: clips.filter((clip) => clip.day !== null && clip.day >= today - 6 && clip.day <= today).length,
    ten_k: Math.max(0, ...clips.map((clip) => clip.verified)),
    top_ten: Number(rank <= 10),
  };
  const changed: TablesInsert<"mission_progress">[] = [];
  const awards: TablesInsert<"point_events">[] = [];
  for (const mission of missions) {
    if (!Object.hasOwn(values, mission.code)) continue;
    const prev = previous.get(mission.id);
    const value = values[mission.code];
    const complete = mission.code === "ten_k" ? value > mission.target : value >= mission.target;
    const completed = prev?.completed_at ?? (complete ? new Date().toISOString() : null);
    const progress = completed ? mission.target : Math.min(mission.target, value);
    if (!prev || prev.progress !== progress || prev.completed_at !== completed) {
      changed.push({ clipper_id: clipperId, mission_id: mission.id, progress, completed_at: completed });
    }
    // Repair an interrupted write even if the progress was committed before the event.
    if (completed) awards.push({
      id: eventId(clipperId + ":mission:" + mission.id), clipper_id: clipperId,
      campaign_id: campaignId, kind: "mission:" + mission.code,
      points: mission.reward_points, created_at: completed,
    });
  }
  return { changed, awards };
}

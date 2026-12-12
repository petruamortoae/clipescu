import type { Tables, TablesInsert } from "@/types/database";
import type { Activity } from "../points/activity";
import { dayNumber } from "../points/rules";

type Mission = Pick<Tables<"missions">, "id" | "code" | "target">;
type Progress = Pick<Tables<"mission_progress">, "mission_id" | "progress" | "completed_at">;

/**
 * Progress of one clipper in one campaign, only the rows that changed. The points of a
 * finished mission come when the clipper claims it (shared PRD, section 27.1).
 */
export function missionProgress(clipperId: string, clips: Activity["records"], rank: number,
  missions: Mission[], progress: Progress[]) {
  const previous = new Map(progress.map((row) => [row.mission_id, row]));
  const today = dayNumber(new Date());
  const values: Record<string, number> = {
    first_clip: clips.length,
    own_angle: clips.filter((clip) => clip.ownAngle).length,
    three_week: clips.filter((clip) => clip.day !== null && clip.day >= today - 6 && clip.day <= today).length,
    ten_k: Math.max(0, ...clips.map((clip) => clip.verified)),
    top_ten: Number(clips.length > 0 && rank <= 10),
  };
  const changed: TablesInsert<"mission_progress">[] = [];
  for (const mission of missions) {
    if (!Object.hasOwn(values, mission.code)) continue;
    const prev = previous.get(mission.id);
    const value = values[mission.code];
    // "Zece mii" asks for more than the target, so the target itself is still one view short.
    const strict = mission.code === "ten_k";
    const complete = strict ? value > mission.target : value >= mission.target;
    const completed = prev?.completed_at ?? (complete ? new Date().toISOString() : null);
    // Progress reads full only for a finished mission, so the bar and the count agree with completion.
    const reached = completed ? mission.target : Math.min(strict ? mission.target - 1 : mission.target, value);
    if (!prev || prev.progress !== reached || prev.completed_at !== completed) {
      changed.push({ clipper_id: clipperId, mission_id: mission.id, progress: reached, completed_at: completed });
    }
  }
  return changed;
}

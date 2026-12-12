import { createHash } from "node:crypto";
import type { Tables, TablesInsert } from "@/types/database";
import { dayString, type computePoints } from "./rules";

// The frozen schema has an id primary key but no unique constraint on event kinds.
// Retries and concurrent workers must choose the same primary key.
export function eventId(key: string) {
  const hash = createHash("sha256").update("clipescu:points:" + key).digest("hex");
  return [hash.slice(0, 8), hash.slice(8, 12), "8" + hash.slice(13, 16),
    "a" + hash.slice(17, 20), hash.slice(20, 32)].join("-");
}

type Kinds = ReturnType<typeof computePoints>["kinds"];
type SavedEvent = Pick<Tables<"point_events">, "id" | "kind" | "submission_id" | "points" | "created_at" | "day">;

/** One-time awards and penalties. View points are added by award_view_points in the database. */
export function clipEventPlan(clipperId: string, campaignId: string,
  clips: { id: string; kinds: Kinds }[], previous: SavedEvent[]) {
  const existing = new Map(previous.map((row) => [row.submission_id + ":" + row.kind, row]));
  const changes: TablesInsert<"point_events">[] = [];
  let total = previous.reduce((sum, event) => sum + event.points, 0);
  for (const clip of clips) {
    for (const [kind, points] of Object.entries(clip.kinds)) {
      const key = clip.id + ":" + kind;
      const saved = existing.get(key);
      if ((saved?.points ?? 0) === points) continue;
      // One-time awards keep their original value, even if a campaign's terms change.
      if (saved && kind !== "violation") continue;
      total += points - (saved?.points ?? 0);
      const now = new Date();
      changes.push({
        id: saved?.id ?? eventId(key), campaign_id: campaignId, clipper_id: clipperId,
        submission_id: clip.id, kind, points, created_at: saved?.created_at ?? now.toISOString(),
        day: saved?.day ?? dayString(now),
      });
    }
  }
  return { changes, total };
}

export const missionEventId = (clipperId: string, missionId: string) =>
  eventId(clipperId + ":mission:" + missionId);

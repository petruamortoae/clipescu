import { createHash } from "node:crypto";
import type { Tables, TablesInsert } from "@/types/database";
import { rows, type Admin } from "./activity";
import type { computePoints } from "./rules";

// The frozen schema has an id primary key but no unique constraint on event kinds.
// Retries and concurrent workers must choose the same primary key.
export function eventId(key: string) {
  const hash = createHash("sha256").update("clipescu:points:" + key).digest("hex");
  return [hash.slice(0, 8), hash.slice(8, 12), "8" + hash.slice(13, 16),
    "a" + hash.slice(17, 20), hash.slice(20, 32)].join("-");
}

type Kinds = ReturnType<typeof computePoints>["kinds"];
export async function writeClipEvents(db: Admin, clipperId: string, campaignId: string,
  clips: { id: string; kinds: Kinds }[]) {
  const previous = rows(await db.from("point_events").select("id, kind, submission_id, points, created_at")
    .eq("clipper_id", clipperId).eq("campaign_id", campaignId));
  const { total, changes } = clipEventPlan(clipperId, campaignId, clips, previous);
  if (changes.length) {
    const { error } = await db.from("point_events").upsert(changes);
    if (error) throw error;
  }
  return total;
}

type SavedEvent = Pick<Tables<"point_events">, "id" | "kind" | "submission_id" | "points" | "created_at">;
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
      if (saved && (kind === "campaign_clip" || kind === "first_pass" || kind === "own_angle")) continue;
      total += points - (saved?.points ?? 0);
      changes.push({
        id: saved?.id ?? eventId(key), campaign_id: campaignId, clipper_id: clipperId,
        submission_id: clip.id, kind, points, created_at: saved?.created_at ?? new Date().toISOString(),
      });
    }
  }
  return { changes, total };
}

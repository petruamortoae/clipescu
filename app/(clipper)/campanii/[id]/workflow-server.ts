import "server-only";

import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import { PROMPT_ATTEMPT_LIMIT, PROMPT_ATTEMPT_MESSAGE, PROMPT_LIMIT, PROMPT_LIMIT_MESSAGE, uploadLimitMessage } from "./workflow";

type Client = Awaited<ReturnType<typeof createClient>>;
type Job = "prompt_clip" | "review_submission";
const timeZone = "Europe/Bucharest";
const calendar = new Intl.DateTimeFormat("sv-SE", { timeZone });
const localHour = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" });

export function campaignHour(now: Date) {
  return Number(localHour.format(now));
}

// At 00:00 UTC Bucharest is still on the same offset as at local midnight.
// Resolve both boundaries separately: a clock change makes the day 23 or 25 hours.
export function campaignDay(now = new Date()) {
  const utc = Date.parse(calendar.format(now) + "T00:00:00Z");
  const midnight = (date: number) =>
    new Date(date - Number(localHour.format(date)) * 3600000).toISOString();
  return { start: midnight(utc), end: midnight(utc + 86400000) };
}

// Concurrent requests seeing the same available slot compete on the existing
// primary key, including when handled by different Next.js processes.
function slotId(scope: string, slot: number) {
  const hash = createHash("sha256").update(scope + ":" + slot).digest("hex");
  return [hash.slice(0, 8), hash.slice(8, 12), "8" + hash.slice(13, 16),
    "a" + hash.slice(17, 20), hash.slice(20, 32)].join("-");
}

export async function nextSlot(
  db: Client, campaignId: string, clipperId: string, type: Job, baseLimit: number,
): Promise<{ id: string } | { error: string }> {
  const { start, end } = campaignDay();
  const prompt = type === "prompt_clip";
  const [rows, stats] = await Promise.all([
    prompt
      ? db.from("library_clips").select("id, status").eq("campaign_id", campaignId)
        .eq("requested_by", clipperId).eq("origin", "prompt").gte("created_at", start).lt("created_at", end)
      : db.from("submissions").select("id, status").eq("campaign_id", campaignId)
        .eq("clipper_id", clipperId).gte("created_at", start).lt("created_at", end),
    prompt ? null : db.from("clipper_stats").select("points").eq("clipper_id", clipperId),
  ]);
  if (rows.error || stats?.error) return { error: "Nu am putut verifica limita de azi. Încearcă din nou." };
  const points = stats?.data?.reduce((total, row) => total + row.points, 0) ?? 0;
  const limit = prompt ? PROMPT_LIMIT : baseLimit + (points >= 10000 ? 2 : 0);
  // A failed row keeps its id, so it still takes a slot number.
  const taken = new Set(rows.data.map(({ id }) => id));
  if (prompt && taken.size >= PROMPT_ATTEMPT_LIMIT) return { error: PROMPT_ATTEMPT_MESSAGE };
  // A request that failed is not the clipper's fault: it does not count towards the daily limit.
  const used = prompt ? rows.data.filter(({ status }) => status !== "failed").length : taken.size;
  if (used >= limit) return { error: prompt ? PROMPT_LIMIT_MESSAGE : uploadLimitMessage(limit) };

  const scope = [campaignId.toLowerCase(), clipperId.toLowerCase(), type, start].join(":");
  let slot = 0;
  while (taken.has(slotId(scope, slot))) slot++;
  return { id: slotId(scope, slot) };
}

// Jobs are private. Only look up IDs obtained from this viewer's own pending rows.
export async function queuedJobs(type: Job, ids: string[]) {
  const result = new Map<string, number>();
  if (!ids.length) return result;
  const field = type === "prompt_clip" ? "library_clip_id" : "submission_id";
  const { data } = await createAdminClient().from("jobs").select("payload, created_at")
    .eq("type", type).eq("status", "queued").in(`payload->>${field}`, ids);
  for (const { payload, created_at } of data ?? []) {
    if (!created_at || !payload || typeof payload !== "object" || Array.isArray(payload)) continue;
    const id = payload[field];
    if (typeof id === "string" && ids.includes(id)) {
      result.set(id, Math.max(0, Date.parse(created_at) + 60001 - Date.now()));
    }
  }
  return result;
}

export { parseVerdict as verdictChecks } from "@/lib/review/rules";

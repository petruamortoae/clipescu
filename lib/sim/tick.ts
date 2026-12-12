import type { Tables } from "@/types/database";
import { rows, type Admin } from "../points/activity";
import { recomputeBatch } from "../points/batch";
import { eventId } from "../points/events";
import { computeScoresForCampaign } from "../score";
import { affinity, drawAudience, drawMetrics, noise, personas, type ClipAttributes, type Persona, type Random } from "./personas";

type Sample = Omit<Tables<"submission_metrics">, "is_simulated" | "submission_id">;

export function nextMetric(persona: Persona, clip: ClipAttributes, previous?: Sample, random: Random = Math.random) {
  const delta = 300 + Math.floor(random() * 2201);
  const old = previous?.views ?? 0;
  const views = old + delta;
  const analytics = drawMetrics(persona, clip, delta, random);
  const gain = (rate: number) => Math.round(delta * rate * noise(random));
  const blend = (prior: number | null | undefined, value: number, precision: number) =>
    Number((((prior ?? value) * old + value * delta) / views).toFixed(precision));
  const avg_watch_s = blend(previous?.avg_watch_s, analytics.avg_watch_s, 2);
  return {
    views, is_simulated: true,
    likes: (previous?.likes ?? 0) + gain(.06),
    comments: (previous?.comments ?? 0) + gain(.006),
    // Follows the artist, as the loaded clips do. A flat rate would change who wins on the compare page.
    shares: (previous?.shares ?? 0) + gain(persona.shares * (.62 + .76 * affinity(persona, clip).fit)),
    saves: (previous?.saves ?? 0) + gain(.01),
    sends: (previous?.sends ?? 0) + analytics.sends,
    profile_visits: (previous?.profile_visits ?? 0) + analytics.profile_visits,
    follows: (previous?.follows ?? 0) + analytics.follows,
    sound_clicks: (previous?.sound_clicks ?? 0) + analytics.sound_clicks,
    avg_watch_s, completion_rate: Number((avg_watch_s / (clip.length_s || 20)).toFixed(5)),
    skip_rate: blend(previous?.skip_rate, analytics.skip_rate, 5),
  };
}

async function advance(db: Admin) {
  const live = rows(await db.from("campaigns").select("id, artist_slug").eq("status", "live"));
  if (!live.length) return 0;
  const artists = new Map(live.map((c) => [c.id, c.artist_slug]));
  const clips = rows(await db.from("submissions")
    .select("id, campaign_id, clipper_id, moment_type, hook_type, platform, length_s, posted_hour, submission_audience(submission_id), submission_metrics(id, captured_at, views, likes, comments, shares, saves, sends, profile_visits, follows, sound_clicks, avg_watch_s, completion_rate, skip_rate)")
    .eq("status", "posted").eq("is_simulated", true).in("campaign_id", [...artists.keys()])
    .order("captured_at", { referencedTable: "submission_metrics", ascending: false, nullsFirst: false })
    .order("id", { referencedTable: "submission_metrics" }).limit(1, { referencedTable: "submission_metrics" }));
  if (!clips.length) return 0;

  const catalog: Record<string, Persona> = personas;
  const now = Date.now();
  const snapshots = clips.map((clip) => {
    const artist = artists.get(clip.campaign_id) ?? "";
    const persona = Object.hasOwn(catalog, artist) ? catalog[artist] : personas.nova;
    const previous = clip.submission_metrics[0];
    const sample = nextMetric(persona, clip, previous);
    const last = previous?.captured_at ? Date.parse(previous.captured_at) : 0;
    const metric = {
      ...sample, submission_id: clip.id, captured_at: new Date(Math.max(now, last + 1)).toISOString(),
      // Concurrent hosts reading the same predecessor must not count the same interval twice.
      id: eventId("tick:" + clip.id + ":" + (previous?.id ?? "start")),
    };
    const audience = clip.submission_audience ? null : {
      submission_id: clip.id, ...drawAudience(persona, clip.length_s || 20, sample),
    };
    return { metric, audience };
  });

  const audiences = snapshots.flatMap((s) => s.audience ? [s.audience] : []);
  const [metrics, audience] = await Promise.all([
    db.from("submission_metrics").upsert(snapshots.map((s) => s.metric), { ignoreDuplicates: true }).select("submission_id"),
    audiences.length ? db.from("submission_audience").upsert(audiences, { ignoreDuplicates: true }) : null,
  ]);
  if (audience?.error) throw audience.error;
  const inserted = rows(metrics);
  if (!inserted.length) return 0;
  const ids = new Set(inserted.map((s) => s.submission_id));
  // The best clip sets the scale of the scores, so every clip and every
  // clipper of these campaigns is counted again. Otherwise the board mixes two scales.
  const moved = clips.filter((clip) => ids.has(clip.id));
  const campaigns = [...new Set(moved.map((clip) => clip.campaign_id))];
  const [others] = await Promise.all([
    db.from("clipper_stats").select("campaign_id, clipper_id").in("campaign_id", campaigns),
    ...campaigns.map((id) => computeScoresForCampaign(id)),
  ]);
  await recomputeBatch(db, [...moved, ...rows(others)]);
  return inserted.length;
}

let running: Promise<number> | undefined;
export function runTick(db: Admin) {
  running ??= advance(db).finally(() => { running = undefined; });
  return running;
}


/** When the newest simulated reading was taken, by any host. Null when there is none. */
export async function lastTickAt(db: Admin): Promise<number | null> {
  const [newest] = rows(await db.from("submission_metrics").select("captured_at")
    .eq("is_simulated", true).order("captured_at", { ascending: false, nullsFirst: false }).limit(1));
  return newest?.captured_at ? Date.parse(newest.captured_at) : null;
}

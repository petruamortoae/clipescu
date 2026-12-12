"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { workerAlive } from "@/lib/worker-status";
import { requireCampaign, requireStaff } from "../../../_lib/access";
import { SOURCE_JOBS } from "./data";

type Result = { error: string | null };

const registerSchema = z.object({
  campaignId: z.uuid(),
  storagePath: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(mp4|mov)$/),
});

/**
 * Called after the browser has uploaded the file: adds the video and starts the work
 * (P1.1). Safe to call again when the answer of the first call was lost.
 */
export async function registerSource(input: z.infer<typeof registerSchema>): Promise<Result> {
  const { campaignId, storagePath } = registerSchema.parse(input);
  const { supabase } = await requireCampaign(campaignId);
  if (!storagePath.startsWith(`${campaignId}/`)) return { error: "Fișierul nu e al campaniei." };

  const { data: existing } = await supabase
    .from("source_videos")
    .select("id")
    .eq("campaign_id", campaignId)
    .eq("storage_path", storagePath)
    .maybeSingle();
  if (existing) return { error: null };

  const { data: source, error } = await supabase
    .from("source_videos")
    .insert({ campaign_id: campaignId, storage_path: storagePath })
    .select("id")
    .single();
  if (error) return { error: "Nu am putut salva materialul. Încearcă din nou." };

  // Service role: requireCampaign checked the owner, and users cannot queue jobs or delete videos.
  const admin = createAdminClient();
  const job = await admin
    .from("jobs")
    .insert({ type: "transcribe", payload: { source_video_id: source.id } });
  if (job.error) {
    await admin.from("source_videos").delete().eq("id", source.id).eq("campaign_id", campaignId);
    return { error: "Nu am putut porni prelucrarea. Încearcă din nou." };
  }
  return { error: null };
}

/** Puts the failed job of a video back in the queue. */
export async function retrySource(input: string): Promise<Result> {
  const sourceId = z.uuid().parse(input);
  const { supabase } = await requireStaff();
  // RLS: a company sees only its own source videos.
  const { data: source } = await supabase
    .from("source_videos")
    .select("id")
    .eq("id", sourceId)
    .maybeSingle();
  if (!source) return { error: "Materialul nu mai există." };

  // Service role for the jobs: the video above proves the owner, and users cannot queue jobs.
  const admin = createAdminClient();
  const { data: job } = await admin
    .from("jobs")
    .select("type, status")
    .in("type", SOURCE_JOBS)
    .eq("payload->>source_video_id", sourceId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  // A second click, or a colleague, already restarted it.
  if (job && job.status !== "failed") return { error: null };

  const type = job?.type ?? "transcribe";
  // Before the job: the worker can take it at once and sets its own status.
  await supabase
    .from("source_videos")
    .update({ status: type === "transcribe" ? "uploaded" : "transcribed" })
    .eq("id", sourceId);
  const { error } = await admin
    .from("jobs")
    .insert({ type, payload: { source_video_id: sourceId } });
  return { error: error ? "Nu am putut reporni. Încearcă din nou." : null };
}

/**
 * True only when the worker machine is known to be off: its last sign of life is older than 90 seconds.
 * False also when it cannot be known, so the page never claims a pause it is not sure of.
 */
export async function workerPaused(input: string): Promise<boolean> {
  const { supabase } = await requireCampaign(z.uuid().parse(input));
  return (await workerAlive(supabase)) === false;
}

/** A job started this recently proves that the worker runs. Same window as WORKER_GONE_MS on the page. */
const WORKER_SEEN_MS = 10 * 60_000;

/**
 * For the queue hint: is the worker busy, or does it not run at all? A company cannot read
 * the jobs of the others, so only this yes or no leaves the server.
 */
export async function workerBusy(input: string): Promise<boolean> {
  await requireCampaign(z.uuid().parse(input));
  const { data, error } = await createAdminClient()
    .from("jobs")
    .select("id")
    .in("status", ["running", "done", "failed"])
    .gte("started_at", new Date(Date.now() - WORKER_SEEN_MS).toISOString())
    .limit(1);
  if (error) throw new Error("Nu am putut verifica coada.");
  return data.length > 0;
}

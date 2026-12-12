"use server";

import { z } from "zod";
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

  const job = await supabase
    .from("jobs")
    .insert({ type: "transcribe", payload: { source_video_id: source.id } });
  if (job.error) {
    await supabase.from("source_videos").delete().eq("id", source.id);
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

  const { data: job } = await supabase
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
  const { error } = await supabase
    .from("jobs")
    .insert({ type, payload: { source_video_id: sourceId } });
  return { error: error ? "Nu am putut reporni. Încearcă din nou." : null };
}

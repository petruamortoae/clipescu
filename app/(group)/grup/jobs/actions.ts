"use server";

import { z } from "zod";
import { requireGroup } from "../_lib/access";

/** The row each job works on. Anybody signed in can queue a job with any payload. */
const targetSchema = z
  .object({ source_video_id: z.uuid(), library_clip_id: z.uuid(), submission_id: z.uuid() })
  .partial();

/** P5.2: "Reîncearcă". Puts a failed job back in the queue, with the row it works on. */
export async function retryJob(input: string): Promise<{ error: string | null }> {
  const id = z.uuid().parse(input);
  const failed = { error: "Nu am putut reporni jobul. Încearcă din nou." };
  const { supabase } = await requireGroup();
  const { data: job } = await supabase
    .from("jobs")
    .select("type, payload, status, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!job) return failed;
  // A second click, or a colleague, already restarted it.
  if (job.status !== "failed") return { error: null };

  const { data: newer, error: unread } = await supabase
    .from("jobs")
    .select("id")
    .eq("type", job.type)
    .contains("payload", JSON.stringify(job.payload ?? {}))
    .gt("created_at", job.created_at ?? "")
    .limit(1);
  if (unread) return failed;
  if (newer.length) return { error: "Există o încercare mai nouă. Folosește-o pe aceea din listă." };

  // Before the job: the worker can take it at once, and it skips rows that look finished.
  const target = targetSchema.safeParse(job.payload).data ?? {};
  if (job.type === "transcribe" || job.type === "auto_clip") {
    if (target.source_video_id) {
      const { error } = await supabase
        .from("source_videos")
        .update({ status: job.type === "transcribe" ? "uploaded" : "transcribed" })
        .eq("id", target.source_video_id)
        .eq("status", "failed");
      if (error) return failed;
    }
  } else if (job.type === "prompt_clip" && target.library_clip_id) {
    const { error } = await supabase
      .from("library_clips")
      .update({ status: "pending", pick_reason: null })
      .eq("id", target.library_clip_id)
      .eq("origin", "prompt")
      .eq("status", "failed");
    if (error) return failed;
  } else if (job.type === "review_submission" && target.submission_id) {
    // The failed review went to a person. If nobody decided yet, the AI tries again.
    const { error } = await supabase
      .from("submissions")
      .update({ status: "uploaded", verdict: null, verdict_reason: null })
      .eq("id", target.submission_id)
      .eq("status", "human_review")
      .eq("appealed", false);
    if (error) return failed;
  }

  const { error } = await supabase
    .from("jobs")
    .update({
      status: "queued",
      error: null,
      // It waits from now on.
      created_at: new Date().toISOString(),
      started_at: null,
      finished_at: null,
    })
    .eq("id", id)
    .eq("status", "failed");
  return error ? failed : { error: null };
}

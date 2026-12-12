import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Enums, Tables } from "@/types/database";

/** Bucket `sources`. The free Supabase plan stops at 50 MB; the contract allows 500. */
export const MAX_SOURCE_MB = 50;

/** The jobs that turn a video into clips. */
export const SOURCE_JOBS: Enums<"job_type_t">[] = ["transcribe", "auto_clip"];

export type Clip = Pick<
  Tables<"library_clips">,
  | "id" | "source_video_id" | "status" | "start_s" | "end_s" | "segments" | "title" | "hook_text"
  | "pick_reason" | "path_captioned" | "path_clean" | "thumbnail_path"
>;
export type Job = Pick<Tables<"jobs">, "id" | "type" | "status" | "error" | "created_at" | "started_at"> & {
  source: string | null;
};
export type Source = {
  id: string;
  status: Enums<"source_status_t">;
  duration_s: number | null;
  created_at: string | null;
  /** The newest job of this video. */
  job: Job | null;
  clips: Clip[];
};

/** Everything the material page shows. Runs on the server first, then in the browser. */
export async function loadSources(
  supabase: SupabaseClient<Database>,
  campaignId: string,
): Promise<Source[]> {
  const videos = await supabase
    .from("source_videos")
    .select("id, status, duration_s, created_at")
    .eq("campaign_id", campaignId)
    .order("created_at", { ascending: false });
  if (videos.error) throw new Error(videos.error.message);
  if (videos.data.length === 0) return [];

  const ids = videos.data.map((video) => video.id);
  const [jobs, clips] = await Promise.all([
    supabase
      .from("jobs")
      .select("id, type, status, error, created_at, started_at, source:payload->>source_video_id")
      // Other types can carry any payload: every signed-in user may queue them.
      .in("type", SOURCE_JOBS)
      .in("payload->>source_video_id", ids)
      .order("created_at", { ascending: false }),
    supabase
      .from("library_clips")
      .select(
        "id, source_video_id, status, start_s, end_s, segments, title, hook_text, pick_reason, path_captioned, path_clean, thumbnail_path",
      )
      .eq("origin", "auto")
      .in("source_video_id", ids)
      .order("start_s"),
  ]);
  if (jobs.error) throw new Error(jobs.error.message);
  if (clips.error) throw new Error(clips.error.message);

  return videos.data.map((video) => ({
    ...video,
    job: jobs.data.find((job) => job.source === video.id) ?? null,
    clips: clips.data.filter((clip) => clip.source_video_id === video.id),
  }));
}

export type Stage = {
  state: "waiting" | "working" | "failed" | "done";
  /** 0 transcribe, 1 pick, 2 cut, 3 finished. */
  step: number;
  label: string;
  percent: number;
};

/** Where a video is on its way to clips (P1.7). */
export function stageOf({ status, job, clips }: Source): Stage {
  const total = clips.length;
  const cut = clips.filter((clip) => !["pending", "processing", "failed"].includes(clip.status)).length;
  const picking = job?.type === "auto_clip";
  const step = picking ? (total > 0 ? 2 : 1) : 0;
  const label = [
    "Transcriere",
    "Aleg momentele",
    `Tai clipurile: ${cut} din ${total}`,
  ][step];
  const percent = [12, 30, 40 + (total ? (cut / total) * 60 : 0)][step];

  if (job?.status === "failed" || (!job && status !== "ready")) {
    return { state: "failed", step, label, percent };
  }
  if (status === "ready" || (picking && job.status === "done")) {
    return {
      state: "done",
      step: 3,
      label: total === 1 ? "Gata: un clip" : `Gata: ${total} clipuri`,
      percent: 100,
    };
  }
  return {
    state: job?.status === "queued" ? "waiting" : "working",
    step,
    label,
    percent,
  };
}

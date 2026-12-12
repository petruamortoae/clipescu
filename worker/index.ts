// Job runner. One process, one job at a time, on the laptop with ffmpeg and the
// Claude Code login: npm run worker
import { createServer } from "node:net";
import { ZodError } from "zod";
import { JobError } from "@/lib/ai/errors";
import { dayString } from "@/lib/points/rules";
import { settlePast } from "@/lib/points/settle";
import type { Enums, Json, Tables } from "@/types/database";
import { db, must, write } from "./db";
import { handleAnalyzeComments } from "./handlers/analyze-comments";
import { handleAutoClip } from "./handlers/auto-clip";
import { clipPayload, handlePromptClip } from "./handlers/prompt-clip";
import { handleReviewSubmission, sendToHuman } from "./handlers/review-submission";
import { sourcePayload, handleTranscribe } from "./handlers/transcribe";

const POLL_MS = 2000;
/** Held while the worker runs, so a second one on this laptop stops at once. */
const LOCK_PORT = 47811;

// Jobs of other types stay queued until their phase is built.
const handlers: Partial<Record<Enums<"job_type_t">, (payload: Json) => Promise<void>>> = {
  transcribe: handleTranscribe,
  auto_clip: handleAutoClip,
  prompt_clip: handlePromptClip,
  review_submission: handleReviewSubmission,
  analyze_comments: handleAnalyzeComments,
};

/** A clipper waits in front of the screen for these, so they go before the others. */
const LIVE: Enums<"job_type_t">[] = ["prompt_clip", "review_submission"];

/** Takes the oldest queued job, live ones first, and marks it as running. */
async function claim(): Promise<Tables<"jobs"> | null> {
  const oldest = (types: Enums<"job_type_t">[]) =>
    must(() =>
      db
        .from("jobs")
        .select("id")
        .eq("status", "queued")
        .in("type", types)
        .order("created_at")
        .limit(1),
    );
  const [next] = [
    ...(await oldest(LIVE)),
    ...(await oldest(Object.keys(handlers) as Enums<"job_type_t">[])),
  ];
  if (!next) return null;
  // The status filter makes the claim atomic, if a second worker ever runs. One
  // attempt only: if the answer is lost, the job is taken back and claimed again.
  const [job] = await must(
    () =>
      db
        .from("jobs")
        .update({ status: "running", started_at: new Date().toISOString(), error: null })
        .eq("id", next.id)
        .eq("status", "queued")
        .select(),
    1,
  );
  return job ?? null;
}

/** What the company sees. Details of unexpected errors stay in the console. */
function describe(error: unknown): string {
  if (error instanceof JobError) return error.message;
  if (error instanceof ZodError) return "Job cu date invalide.";
  return "Prelucrarea s-a oprit neașteptat. Verifică internetul pe laptopul cu workerul și încearcă din nou.";
}

/**
 * The pages follow the row the job worked on, not only the job. By job type: a
 * clipper can queue a prompt_clip job with any payload, also the id of a source.
 */
async function markFailed(job: Tables<"jobs">): Promise<void> {
  if (job.type === "transcribe" || job.type === "auto_clip") {
    const { source_video_id: id } = sourcePayload.parse(job.payload);
    await write(() => db.from("source_videos").update({ status: "failed" }).eq("id", id), Infinity);
  }
  if (job.type === "prompt_clip") {
    const { library_clip_id: id } = clipPayload.parse(job.payload);
    await write(
      () =>
        db
          .from("library_clips")
          .update({
            status: "failed",
            pick_reason: "Nu am reușit să tai clipul. Mai încearcă o dată.",
          })
          .eq("id", id)
          .eq("origin", "prompt")
          .in("status", ["pending", "processing"]),
      Infinity,
    );
  }
  if (job.type === "review_submission") await sendToHuman(job.payload);
}

async function runJob(job: Tables<"jobs">): Promise<void> {
  const label = `${job.type} ${job.id.slice(0, 8)}`;
  const started = Date.now();
  const seconds = () => `${((Date.now() - started) / 1000).toFixed(1)} s`;
  console.log(`> ${label} started`);

  let message: string | null = null;
  try {
    await handlers[job.type]!(job.payload);
    console.log(`< ${label} done in ${seconds()}`);
  } catch (error) {
    message = describe(error);
    console.error(`! ${label} failed after ${seconds()}:`, error);
    await markFailed(job).catch((reason) => console.error("  row not marked as failed:", reason));
  }
  const result = {
    status: message === null ? ("done" as const) : ("failed" as const),
    error: message,
    finished_at: new Date().toISOString(),
  };
  // Waits as long as the network is down: nothing else could run meanwhile, and a
  // lost result would repeat the whole job.
  await write(() => db.from("jobs").update(result).eq("id", job.id), Infinity);
}

/** Only one worker runs, so a job that is "running" while the loop is idle was cut off. */
async function takeBackInterrupted(): Promise<void> {
  const interrupted = await must(() =>
    db
      .from("jobs")
      .update({ status: "queued", started_at: null })
      .eq("status", "running")
      .select("id"),
  );
  if (interrupted.length) console.log(`Took back ${interrupted.length} interrupted jobs`);
}

/** A second worker would take back the running jobs of the first and repeat them. */
function onlyOne(): Promise<void> {
  return new Promise((resolve) => {
    createServer()
      .on("error", () => {
        console.error("Another worker already runs on this laptop. Use that one.");
        process.exit(1);
      })
      .listen(LOCK_PORT, "127.0.0.1", resolve)
      .unref();
  });
}

let settledOn = "";
let settleAfter = 0;
/** At 00:00 in Bucharest, and once after a start. The loop comes back every 2 seconds. */
async function settleAtMidnight(): Promise<void> {
  const today = dayString(new Date());
  if (today === settledOn || Date.now() < settleAfter) return;
  try {
    const { days, settled, bonuses } = await settlePast();
    settledOn = today;
    if (days.length) console.log(`Settled up to ${days.at(-1)}: ${settled} new rows, ${bonuses.length} streak bonuses`);
  } catch (error) {
    // The jobs go on. A second try is safe, settled days are skipped.
    settleAfter = Date.now() + 60_000;
    console.error("Day not settled, trying again in a minute:", error);
  }
}

async function main() {
  await onlyOne();
  let stopping = false;
  process.on("SIGINT", () => {
    if (stopping) process.exit(1);
    stopping = true;
    console.log("Stopping after the current job. Press Ctrl+C again to stop now.");
  });

  console.log(`Worker ready (${Object.keys(handlers).join(", ")}). Waiting for jobs.`);
  // After a start and after every error, a job may have been left behind.
  let recover = true;
  while (!stopping) {
    try {
      if (recover) await takeBackInterrupted();
      recover = false;
      await settleAtMidnight();
      const job = await claim();
      if (job) {
        await runJob(job);
        continue;
      }
    } catch (error) {
      // Usually the network.
      recover = true;
      console.error("Worker loop:", error instanceof Error ? error.message : error);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

void main();

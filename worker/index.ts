// Job runner. One process with two lanes, one job at a time in each, on the laptop
// with ffmpeg and the OpenAI key: npm run worker
import { createServer } from "node:net";
import { ZodError } from "zod";
import { JobError } from "@/lib/ai/errors";
import { dayString } from "@/lib/points/rules";
import { settlePast } from "@/lib/points/settle";
import type { Enums, Json, Tables } from "@/types/database";
import { releasingFiles } from "./cache";
import { db, must, write } from "./db";
import { handleAnalyzeComments } from "./handlers/analyze-comments";
import { handleAutoClip } from "./handlers/auto-clip";
import { clipPayload, handlePromptClip } from "./handlers/prompt-clip";
import { handleReviewSubmission, sendToHuman } from "./handlers/review-submission";
import { sourcePayload, handleTranscribe } from "./handlers/transcribe";
import { startHeartbeat } from "./heartbeat";
import { tickSimulator } from "./sim";
import { isStopping, requestStop, stoppingSoon } from "./stop";
import { sweepTemp } from "./temp";

const POLL_MS = 2000;
/** Held while the worker runs, so a second one on this laptop stops at once. */
const LOCK_PORT = 47811;

type JobType = Enums<"job_type_t">;

// Jobs of other types stay queued until their phase is built. A handler may return
// a note for the company: the job is done, but not all of it worked.
const handlers: Partial<Record<JobType, (payload: Json) => Promise<string | void>>> = {
  transcribe: handleTranscribe,
  auto_clip: handleAutoClip,
  prompt_clip: handlePromptClip,
  review_submission: handleReviewSubmission,
  analyze_comments: handleAnalyzeComments,
};

/**
 * A clipper waits in front of the screen for the live jobs, so they have their own
 * lane: a company upload that takes minutes never stands in front of them.
 */
const LANES: Record<"live" | "long", JobType[]> = {
  live: ["prompt_clip", "review_submission"],
  long: ["transcribe", "auto_clip", "analyze_comments"],
};

/** Takes the oldest queued job of a lane and marks it as running. */
async function claim(types: JobType[]): Promise<Tables<"jobs"> | null> {
  const [next] = await must(() =>
    db
      .from("jobs")
      .select("id")
      .eq("status", "queued")
      .in("type", types)
      .order("created_at")
      .limit(1),
  );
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
  let failed = false;
  try {
    // The cached sources the handler takes stay on disk until it ends.
    const note = await releasingFiles(() => handlers[job.type]!(job.payload));
    console.log(`< ${label} done in ${seconds()}${note ? `: ${note}` : ""}`);
    if (note) message = note;
  } catch (error) {
    if (await stoppingSoon()) {
      // Ctrl+C also ends the ffmpeg of this job. Nothing is wrong with the job: it
      // goes back in the queue and the handlers continue where they stopped.
      console.log(`- ${label} put back in the queue after ${seconds()}`);
      await write(
        () => db.from("jobs").update({ status: "queued", started_at: null }).eq("id", job.id),
        Infinity,
      );
      return;
    }
    failed = true;
    message = describe(error);
    console.error(`! ${label} failed after ${seconds()}:`, error);
    await markFailed(job).catch((reason) => console.error("  row not marked as failed:", reason));
  }
  const result = {
    status: failed ? ("failed" as const) : ("done" as const),
    error: message,
    finished_at: new Date().toISOString(),
  };
  // Waits as long as the network is down: nothing else of this lane could run
  // meanwhile, and a lost result would repeat the whole job.
  await write(() => db.from("jobs").update(result).eq("id", job.id), Infinity);
}

/**
 * Only one worker runs, so a job that is "running" while its lane is idle was cut
 * off. Only the types of that lane: the other lane may be in the middle of a job.
 */
async function takeBackInterrupted(types: JobType[]): Promise<void> {
  const interrupted = await must(() =>
    db
      .from("jobs")
      .update({ status: "queued", started_at: null })
      .eq("status", "running")
      .in("type", types)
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
/** At 00:00 in Bucharest, and once after a start. The live lane comes back every 2 seconds. */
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

const pause = () => new Promise((resolve) => setTimeout(resolve, POLL_MS));

/** One job after the other, of the given types only. */
async function runLane(name: keyof typeof LANES): Promise<void> {
  const types = LANES[name];
  // After a start and after every error, a job may have been left behind.
  let recover = true;
  while (!isStopping()) {
    try {
      if (recover) await takeBackInterrupted(types);
      recover = false;
      // In one lane only, so the day is never settled twice at once. The live one
      // is never busy for long.
      if (name === "live") await settleAtMidnight();
      const job = await claim(types);
      if (job) {
        await runJob(job);
        continue;
      }
    } catch (error) {
      // Usually the network.
      recover = true;
      console.error(`Worker lane ${name}:`, error instanceof Error ? error.message : error);
    }
    await pause();
  }
}

/** The view simulator, beside the lanes: a long job must not freeze the leaderboard. */
async function runSimulator(): Promise<void> {
  while (!isStopping()) {
    await tickSimulator();
    await pause();
  }
}

async function main() {
  await onlyOne();
  const stop = () => {
    if (isStopping()) process.exit(1);
    requestStop();
    console.log("Stopping after the current jobs. Press Ctrl+C again to stop now.");
  };
  // Ctrl+C, Ctrl+Break, a closed console window and a kill all end the ffmpeg
  // children as well. Each of them is a stop, never a failed job. Windows gives a
  // closed window about ten seconds, enough to put the job back in the queue.
  for (const signal of ["SIGINT", "SIGBREAK", "SIGHUP", "SIGTERM"] as const) process.on(signal, stop);
  // Folders that an antivirus or a crash kept from being deleted in an earlier run.
  void sweepTemp();

  console.log(`Worker ready (${Object.keys(handlers).join(", ")}). Waiting for jobs.`);
  // Beside the lanes, so the app knows the worker runs also during a job of many minutes.
  const stopHeartbeat = startHeartbeat();
  await Promise.all([runLane("live"), runLane("long"), runSimulator()]);
  stopHeartbeat();
}

void main();

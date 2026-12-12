import { HEARTBEAT_MS, heartbeatTable } from "@/lib/worker-status";
import { db } from "./db";

let failed = false;

/** One write. The database sets the time itself, so the clock of this laptop does not matter. */
async function beat(): Promise<void> {
  let problem: string | null;
  try {
    const { error } = await heartbeatTable(db).upsert({ id: true });
    problem = error?.message ?? null;
  } catch (error) {
    problem = error instanceof Error ? error.message : String(error);
  }
  // Said once, not every 25 seconds. The jobs go on without it.
  if (problem && !failed) console.error("Heartbeat not written, the app may show a pause:", problem);
  if (!problem && failed) console.log("Heartbeat written again.");
  failed = problem !== null;
}

/**
 * Tells the app that the worker runs: at once, then every 25 seconds, also while a long
 * job is in work and while the last jobs end after Ctrl+C. Returns the function that ends it.
 */
export function startHeartbeat(): () => void {
  void beat();
  const timer = setInterval(() => void beat(), HEARTBEAT_MS);
  // Never the reason the process stays open.
  timer.unref();
  return () => clearInterval(timer);
}

import { lastTickAt, runTick } from "@/lib/sim/tick";
import { db } from "./db";

const TICK_MS = 20_000;
/** A browser tab of a group admin ticks every few seconds. Then the worker stays out. */
const BROWSER_FRESH_MS = 10_000;

let nextAt = 0;

/**
 * Keeps the simulated views moving when no group admin has the page open. Called
 * often, acts every 20 seconds, only with DEMO_MODE=true. Never throws: the
 * simulator must not stop the job lanes.
 */
export async function tickSimulator(): Promise<void> {
  if (process.env.DEMO_MODE !== "true" || Date.now() < nextAt) return;
  nextAt = Date.now() + TICK_MS;
  try {
    const last = await lastTickAt(db);
    // Both together would double the pace of the views.
    if (last !== null && Date.now() - last < BROWSER_FRESH_MS) return;
    const updated = await runTick(db);
    if (updated) console.log(`~ simulator: ${updated} clips moved`);
  } catch (error) {
    console.error("Simulator tick:", error instanceof Error ? error.message : error);
  }
}

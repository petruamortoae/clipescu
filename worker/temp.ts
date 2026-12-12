import { readdir, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

// Working folders of the jobs, made with mkdtemp in the temp folder of the system.
// "clipescu-sources" is the cache of source videos and is never one of them.
const PREFIXES = ["clipescu-clip-", "clipescu-audio-", "clipescu-review-", "clipescu-pieces-"];
/** No job works that long in one folder. */
const STALE_MS = 6 * 60 * 60 * 1000;
/** Later tries for a folder that could not be deleted at once. */
const LATER_MS = [5_000, 30_000, 120_000];

const remove = (dir: string) => rm(dir, { recursive: true, force: true, maxRetries: 3 });

/**
 * Deletes a working folder. Never throws: the job that used it is finished, or has
 * its own error to report. On Windows an antivirus or a player can hold a file for
 * a while, so a folder that stays is tried again later, without making the job wait.
 */
export async function removeTemp(dir: string): Promise<void> {
  try {
    await remove(dir);
  } catch {
    retryLater(dir, 0);
  }
}

function retryLater(dir: string, round: number): void {
  // Still there after the last try: the sweep of the next worker start takes it.
  if (round >= LATER_MS.length) return;
  // The timer does not keep a stopping worker alive.
  setTimeout(() => {
    remove(dir).catch(() => retryLater(dir, round + 1));
  }, LATER_MS[round]).unref();
}

/** The names among `entries` that are working folders nobody has touched for hours. */
export function staleTemp(entries: { name: string; modified: number }[], now: number): string[] {
  return entries
    .filter(({ name }) => PREFIXES.some((prefix) => name.startsWith(prefix)))
    .filter(({ modified }) => now - modified > STALE_MS)
    .map(({ name }) => name);
}

/** At the start of the worker: what earlier runs left behind. Never throws. */
export async function sweepTemp(): Promise<void> {
  const root = os.tmpdir();
  const names = await readdir(root).catch(() => []);
  const entries = await Promise.all(
    names
      .filter((name) => name.startsWith("clipescu-"))
      .map(async (name) => {
        const modified = await stat(path.join(root, name)).then(
          (stats) => stats.mtimeMs,
          () => null,
        );
        return modified === null ? [] : [{ name, modified }];
      }),
  );
  const stale = staleTemp(entries.flat(), Date.now());
  await Promise.all(stale.map((name) => remove(path.join(root, name)).catch(() => {})));
  if (stale.length) console.log(`Removed ${stale.length} leftover temp folders`);
}

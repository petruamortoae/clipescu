import { AsyncLocalStorage } from "node:async_hooks";

// The two lanes share the cache of source videos. A file that a running job reads
// must survive the prune that the other lane starts after its own download.
const inUse = new Map<string, number>();
/** The files the current job took. Each lane runs its job in its own context. */
const taken = new AsyncLocalStorage<string[]>();

/** Marks a file as needed until the current job ends. Outside a job it does nothing. */
export function hold(file: string): void {
  const files = taken.getStore();
  if (!files) return;
  files.push(file);
  inUse.set(file, (inUse.get(file) ?? 0) + 1);
}

export function isHeld(file: string): boolean {
  return inUse.has(file);
}

/** Runs a job and then lets go of every file it took, also when it fails. */
export async function releasingFiles<T>(job: () => Promise<T>): Promise<T> {
  const files: string[] = [];
  try {
    return await taken.run(files, job);
  } finally {
    for (const file of files) {
      const count = (inUse.get(file) ?? 1) - 1;
      if (count > 0) inUse.set(file, count);
      else inUse.delete(file);
    }
  }
}

/**
 * The cached files to delete: all but the `keep` most recently used. Never one a
 * job holds, and never a ".part": that download is still running.
 */
export function prunable(
  files: { file: string; used: number }[],
  keep: number,
  held: (file: string) => boolean = isHeld,
): string[] {
  return files
    .filter(({ file }) => !file.endsWith(".part"))
    .sort((a, b) => b.used - a.used)
    .slice(keep)
    .map(({ file }) => file)
    .filter((file) => !held(file));
}

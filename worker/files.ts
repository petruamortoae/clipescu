import { createWriteStream } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, stat, utimes, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { JobError } from "@/lib/ai/errors";
import { hold, prunable } from "./cache";
import { db } from "./db";
import { isStopping } from "./stop";

// Source videos stay on disk between jobs: transcribe, auto_clip and every live
// prompt clip need the same file, and the prompt clip has 25 seconds in total.
const CACHE = path.join(os.tmpdir(), "clipescu-sources");
const CACHED_SOURCES = 4;

async function exists(file: string): Promise<boolean> {
  return stat(file).then(
    () => true,
    () => false,
  );
}

type Source = { id: string; storage_path: string };

/** A prompt clip without a match ends before its download does. The next job joins it. */
const downloads = new Map<string, Promise<string>>();

const cachePath = (source: Source) =>
  path.join(CACHE, `${source.id}${path.extname(source.storage_path).toLowerCase()}`);

/**
 * Local path of a source video. Downloads it when it is not cached yet. The file is
 * held until the job that asked ends, so a prune of the other lane leaves it alone.
 */
export function getSource(source: Source): Promise<string> {
  hold(cachePath(source));
  let download = downloads.get(source.id);
  if (!download) {
    download = fetchSource(source).finally(() => downloads.delete(source.id));
    downloads.set(source.id, download);
  }
  return download;
}

async function fetchSource(source: Source): Promise<string> {
  await mkdir(CACHE, { recursive: true });
  const file = cachePath(source);
  if (await exists(file)) {
    const now = new Date();
    await utimes(file, now, now);
    return file;
  }

  const partial = `${file}.part`;
  await downloadFile("sources", source.storage_path, partial);
  await rename(partial, file);
  await pruneCache();
  return file;
}

export class MissingFile extends JobError {
  constructor() {
    super("Nu găsesc fișierul video încărcat. Încarcă-l din nou.");
  }
}

type Bucket = "sources" | "submissions";

/** Tries in a row that brought nothing. One that moved the file forward does not count. */
const EMPTY_TRIES = 3;
/** The end of it all, however slowly the file grows. */
const MAX_TRIES = 12;
/** A connection that sends nothing for this long is dead. */
const STALL_MS = 30_000;

const sizeOf = (file: string) =>
  stat(file).then(
    (stats) => stats.size,
    () => 0,
  );

/**
 * Beside a file that is not whole yet: which version of the stored file its bytes
 * are from. A company can upload again to the same path, so bytes without this
 * note are never continued.
 */
const versionFile = (target: string) => `${target}.version`;

/** The bytes on disk that may be continued, and the version they belong to. */
async function onDisk(target: string): Promise<{ have: number; saved: string | null }> {
  const have = await sizeOf(target);
  if (!have) return { have: 0, saved: null };
  const saved = (await readFile(versionFile(target), "utf8").catch(() => "")).trim();
  if (saved) return { have, saved };
  // Nothing says which file these bytes are from: the download starts clean.
  await rm(target, { force: true });
  return { have: 0, saved: null };
}

/**
 * Downloads a file from a private bucket. The event runs on a hotspot: after a
 * drop the download goes on from the bytes that are already on disk, when they are
 * from the same version of the file, and gives up only after three tries in a row
 * that brought nothing.
 */
export async function downloadFile(bucket: Bucket, storagePath: string, target: string) {
  for (let tries = 1, empty = 0; ; tries++) {
    const { have: before, saved } = await onDisk(target);
    try {
      await download(bucket, storagePath, target, before, saved);
      await rm(versionFile(target), { force: true }).catch(() => {});
      return;
    } catch (error) {
      // A stopping worker does not wait for the network: the job goes back in the queue.
      if (error instanceof JobError || isStopping()) throw error;
      const grew = (await sizeOf(target)) > before;
      empty = grew ? 0 : empty + 1;
      if (empty >= EMPTY_TRIES || tries >= MAX_TRIES) {
        throw new JobError("Nu am putut descărca videoclipul. Verifică internetul laptopului cu workerul.");
      }
      await new Promise((resolve) => setTimeout(resolve, grew ? 1000 : empty * 1500));
    }
  }
}

type Headers = { get(name: string): string | null };

/** What names one version of a stored file: its ETag, or else when it was last changed. */
export function versionOf(headers: Headers): string | null {
  return headers.get("etag")?.trim() || headers.get("last-modified")?.trim() || null;
}

/**
 * The headers that ask for the bytes from `have` on, only if the file is still the
 * version `saved`. Without bytes, or without a version to check them against, the
 * whole file is asked for.
 */
export function rangeHeaders(have: number, saved: string | null): Record<string, string> | undefined {
  if (!(have > 0) || !saved) return undefined;
  const range = `bytes=${have}-`;
  // If-Range takes a strong ETag or a date. A weak ETag is compared on the answer alone.
  return saved.startsWith("W/") ? { range } : { range, "if-range": saved };
}

/**
 * Where to write the answer to a request that asked for the bytes from `have` on:
 * `have` when the server continues there, 0 when it sends the whole file, "done"
 * when nothing was left to send, null when the answer cannot be used. `same` says
 * that the answer names the version the bytes on disk are from: a server that
 * ignores If-Range, or does not say which version it sends, is never continued.
 */
export function resumeAt(
  have: number,
  status: number,
  contentRange: string | null,
  same: boolean,
): number | "done" | null {
  if (status === 200) return 0;
  if (status === 206) return same && contentRange?.startsWith(`bytes ${have}-`) ? have : null;
  // Past the end: the drop came after the last byte, or the file on disk is not this one.
  if (status === 416 && have > 0) {
    return same && contentRange?.trim() === `bytes */${have}` ? "done" : null;
  }
  return null;
}

async function download(
  bucket: Bucket,
  storagePath: string,
  target: string,
  have: number,
  saved: string | null,
): Promise<void> {
  const { data, error } = await db.storage.from(bucket).createSignedUrl(storagePath, 3600);
  if (error) {
    if (/not.?found/i.test(error.message)) throw new MissingFile();
    throw error;
  }
  const stalled = new AbortController();
  const timer = setTimeout(() => stalled.abort(new Error("Download stalled")), STALL_MS);
  try {
    const response = await fetch(data.signedUrl, {
      headers: rangeHeaders(have, saved),
      signal: stalled.signal,
    });
    const version = versionOf(response.headers);
    const at = resumeAt(
      have,
      response.status,
      response.headers.get("content-range"),
      saved !== null && version === saved,
    );
    if (at === "done") return;
    if (at === null || !response.body) {
      // What is on disk does not fit the file any more: the next try starts clean.
      if (have > 0) await rm(target, { force: true }).catch(() => {});
      throw new Error(`Download failed (${response.status})`);
    }
    if (at === 0) {
      // A new start. The old bytes go first, then the note about the new ones, so
      // a stop between the two never leaves bytes under the wrong version.
      await rm(target, { force: true });
      if (version) await writeFile(versionFile(target), version);
      else await rm(versionFile(target), { force: true });
    }
    await pipeline(
      Readable.fromWeb(response.body as ReadableStream<Uint8Array>),
      new Transform({
        transform(chunk, _encoding, pass) {
          timer.refresh();
          pass(null, chunk);
        },
      }),
      createWriteStream(target, { flags: at > 0 ? "a" : "w" }),
    );
  } finally {
    clearTimeout(timer);
  }
}

/** A ".part" this old is not a running download, and nobody came back for it. */
const OLD_PART_MS = 24 * 60 * 60 * 1000;

/** Never throws: the source that was just downloaded is good, whatever the cache does. */
async function pruneCache(): Promise<void> {
  const names = await readdir(CACHE).catch(() => []);
  const files = await Promise.all(
    names.map(async (name) => {
      const file = path.join(CACHE, name);
      // A ".part" of the other lane may be renamed between readdir and stat.
      const used = await stat(file).then(
        (stats) => stats.mtimeMs,
        () => null,
      );
      return used === null ? [] : [{ file, used }];
    }),
  );
  // The note beside a ".part" is not a cached source: it lives and goes with its part.
  const unfinished = (file: string) => file.endsWith(".part") || file.endsWith(".part.version");
  const parts = files.flat().filter(({ file }) => file.endsWith(".part"));
  const oldParts = parts
    .filter(({ used }) => Date.now() - used > OLD_PART_MS)
    .map(({ file }) => file);
  // A note is written once, at the start: its age says nothing. It goes with its part.
  const kept = new Set(parts.map(({ file }) => file).filter((file) => !oldParts.includes(file)));
  const notes = files
    .flat()
    .map(({ file }) => file)
    .filter((file) => file.endsWith(".part.version") && !kept.has(file.slice(0, -".version".length)));
  const sources = files.flat().filter(({ file }) => !unfinished(file));
  // Windows refuses to delete a file that is open: the next prune takes it.
  for (const file of [...prunable(sources, CACHED_SOURCES), ...oldParts, ...notes]) {
    await rm(file, { force: true }).catch(() => {});
  }
}

const TYPES: Record<string, string> = { ".mp4": "video/mp4", ".jpg": "image/jpeg" };

/** Uploads to the public bucket `clips`. Retries, because the event runs on a hotspot. */
export async function uploadClipFile(
  file: string,
  storagePath: string,
  attempts = 3,
): Promise<void> {
  const body = await readFile(file);
  for (let attempt = 1; ; attempt++) {
    const { error } = await db.storage.from("clips").upload(storagePath, body, {
      contentType: TYPES[path.extname(file)],
      upsert: true,
    });
    if (!error) return;
    if (attempt >= attempts) throw new Error(`Upload of ${storagePath} failed: ${error.message}`);
    await new Promise((resolve) => setTimeout(resolve, Math.min(attempt, 6) * 1500));
  }
}

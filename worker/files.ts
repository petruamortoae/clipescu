import { createWriteStream } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, stat, utimes } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { JobError } from "@/lib/ai/errors";
import { hold, prunable } from "./cache";
import { db } from "./db";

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

/** Downloads a file from a private bucket. Three attempts: the event runs on a hotspot. */
export async function downloadFile(bucket: Bucket, storagePath: string, target: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await download(bucket, storagePath, target);
    } catch (error) {
      if (error instanceof JobError) throw error;
      if (attempt === 3) {
        throw new JobError("Nu am putut descărca videoclipul. Verifică internetul laptopului cu workerul.");
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
  }
}

async function download(bucket: Bucket, storagePath: string, target: string): Promise<void> {
  const { data, error } = await db.storage.from(bucket).createSignedUrl(storagePath, 3600);
  if (error) {
    if (/not.?found/i.test(error.message)) throw new MissingFile();
    throw error;
  }
  const response = await fetch(data.signedUrl);
  if (!response.ok || !response.body) {
    throw new Error(`Download failed (${response.status})`);
  }
  await pipeline(
    Readable.fromWeb(response.body as ReadableStream<Uint8Array>),
    createWriteStream(target),
  );
}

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
  // Windows refuses to delete a file that is open: the next prune takes it.
  for (const file of prunable(files.flat(), CACHED_SOURCES)) {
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

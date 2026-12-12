import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ffmpeg, findSilences, probeDuration, type Silence } from "@/lib/video/ffmpeg";
import { JobError } from "./errors";
import { punctuate, snapToSilences } from "./sentences";

export type Segment = { start: number; end: number; text: string };
export type Word = { start: number; end: number; word: string };
/** Shape of source_videos.transcript. Words carry their punctuation. */
export type Transcript = { segments: Segment[]; words: Word[] };

// The audio is cut at pauses and the pieces run in parallel: much faster than one
// long request, and word times drift less. A piece never passes 10 minutes, which
// keeps it far below the API limit of 25 MB.
const PIECE_SECONDS = 75;
const MAX_PIECE_SECONDS = 600;
const PARALLEL_REQUESTS = 5;

/** Start times of the pieces. Cuts fall in the middle of a pause. */
export function cutPoints(duration: number, silences: Silence[]): number[] {
  const points = [0];
  for (;;) {
    const from = points.at(-1)!;
    if (duration - from <= PIECE_SECONDS * 1.3) return points;
    const middles = silences
      .map(({ start, end }) => ({ at: (start + end) / 2, length: end - start }))
      .filter(({ at }) => at > from + PIECE_SECONDS * 0.6 && at < duration - 5);
    // The longest pause around the target length, or the next one after that.
    const near = middles
      .filter(({ at }) => at < from + PIECE_SECONDS * 1.3)
      .sort((a, b) => b.length - a.length)[0];
    const next = (near ?? middles[0])?.at ?? Infinity;
    const cut = Math.min(next, from + MAX_PIECE_SECONDS);
    if (cut >= duration - 1) return points;
    points.push(cut);
  }
}

/**
 * Speech to text for a video or audio file, in Romanian. `names` are spellings
 * the model should know, for example the artist and the track.
 */
export async function transcribe(file: string, names: string[] = []): Promise<Transcript> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "clipescu-audio-"));
  try {
    await ffmpeg(
      ["-i", path.resolve(file), "-vn", "-ac", "1", "-ar", "16000", "-b:a", "64k", "audio.mp3"],
      dir,
    );
    const audio = path.join(dir, "audio.mp3");
    const silences = await findSilences(audio);
    const points = cutPoints(await probeDuration(audio), silences);

    const parts: Transcript[] = [];
    const queue = [...points.entries()];
    const next = async (): Promise<void> => {
      for (let item = queue.shift(); item; item = queue.shift()) {
        const [index, offset] = item;
        const piece = `piece${index}.mp3`;
        const until = points[index + 1];
        const range = ["-ss", String(offset), ...(until ? ["-to", String(until)] : [])];
        await ffmpeg([...range, "-i", "audio.mp3", "-b:a", "64k", piece], dir);
        const part = await callApi(await readFile(path.join(dir, piece)), names);
        const shift = <T extends { start: number; end: number }>(value: T): T => ({
          ...value,
          start: value.start + offset,
          end: value.end + offset,
        });
        parts[index] = { segments: part.segments.map(shift), words: part.words.map(shift) };
      }
    };
    const runs = await Promise.allSettled(
      Array.from({ length: PARALLEL_REQUESTS }, () =>
        next().catch((error: unknown) => {
          queue.length = 0;
          throw error;
        }),
      ),
    );
    // All pieces have stopped by now: Windows cannot delete the folder of a running ffmpeg.
    const failure = runs.find((run) => run.status === "rejected");
    if (failure) throw failure.reason;

    const rounded = <T extends { start: number; end: number }>(value: T): T => ({
      ...value,
      start: Math.round(value.start * 100) / 100,
      end: Math.round(value.end * 100) / 100,
    });
    return {
      segments: parts.flatMap((part) => part.segments).map(rounded),
      words: snapToSilences(parts.flatMap((part) => part.words), silences).map(rounded),
    };
  } finally {
    // A leftover temp folder must not hide the real error.
    await rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  }
}

async function callApi(audio: Buffer<ArrayBuffer>, names: string[]): Promise<Transcript> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new JobError("Lipsește OPENAI_API_KEY din .env.local pe laptopul cu workerul.");

  for (let attempt = 1; ; attempt++) {
    const form = new FormData();
    form.append("file", new Blob([audio], { type: "audio/mpeg" }), "audio.mp3");
    // Only whisper-1 returns word timestamps.
    form.append("model", process.env.TRANSCRIBE_MODEL || "whisper-1");
    form.append("language", "ro");
    form.append("response_format", "verbose_json");
    form.append("timestamp_granularities[]", "word");
    form.append("timestamp_granularities[]", "segment");
    form.append(
      "prompt",
      ["Vorbire în română, cu diacritice și punctuație.", ...names.map((name) => `${name}.`)].join(" "),
    );

    let status: number | undefined;
    let reason: string;
    try {
      const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST",
        headers: { authorization: `Bearer ${key}` },
        body: form,
        signal: AbortSignal.timeout(5 * 60_000),
      });
      if (response.ok) {
        const data = (await response.json()) as Partial<Transcript>;
        const segments = (data.segments ?? []).map(({ start, end, text }) => ({
          start,
          end,
          text: text.trim(),
        }));
        return { segments, words: punctuate(data.words ?? [], segments) };
      }
      status = response.status;
      reason = (await response.text()).slice(0, 300);
    } catch (error) {
      reason = String(error);
    }

    if (status === 401) {
      throw new JobError("Cheia OPENAI_API_KEY nu este acceptată. Verifică .env.local.");
    }
    if (reason.includes("insufficient_quota")) {
      throw new JobError("Contul OpenAI nu mai are credit pentru transcriere.");
    }
    const temporary = status === undefined || status === 429 || status >= 500;
    if (!temporary || attempt === 3) {
      throw new Error(`Transcription failed (${status ?? "network"}): ${reason}`);
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
  }
}

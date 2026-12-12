import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ffmpeg, findSilences, probeDuration, type Silence } from "@/lib/video/ffmpeg";
import { JobError } from "./errors";
import { punctuate, snapToSilences } from "./sentences";

export type Segment = { start: number; end: number; text: string };
export type Word = { start: number; end: number; word: string };
/**
 * Shape of source_videos.transcript. Words carry their punctuation. `language` is
 * the ISO 639-1 code; transcripts made before the language was detected have none
 * and are Romanian.
 */
export type Transcript = { segments: Segment[]; words: Word[]; language?: string };

// The audio is cut at pauses and the pieces run in parallel: much faster than one
// long request, and word times drift less. A piece never passes 10 minutes, which
// keeps it far below the API limit of 25 MB.
const PIECE_SECONDS = 75;
const MAX_PIECE_SECONDS = 600;
const PARALLEL_REQUESTS = 5;
/** A few words over music say little about the language. */
const MIN_DETECT_WORDS = 8;

// Whisper names the detected language in English; the request wants the code.
const LANGUAGE_CODES: Record<string, string> = {
  romanian: "ro", moldavian: "ro", moldovan: "ro", english: "en", french: "fr", german: "de",
  spanish: "es", italian: "it", portuguese: "pt", dutch: "nl", hungarian: "hu", bulgarian: "bg",
  ukrainian: "uk", russian: "ru", serbian: "sr", polish: "pl", greek: "el", turkish: "tr",
};

/** The code for a language named by Whisper. Undefined when it is not in the list. */
export function languageCode(name: string | undefined): string | undefined {
  const key = name?.trim().toLowerCase();
  if (!key) return undefined;
  if (Object.hasOwn(LANGUAGE_CODES, key)) return LANGUAGE_CODES[key];
  return Object.values(LANGUAGE_CODES).includes(key) ? key : undefined;
}

/** The code a piece detected, when it has enough words to be believed. */
export function heardLanguage(piece: { words: unknown[]; detected?: string }): string | undefined {
  return piece.words.length >= MIN_DETECT_WORDS ? languageCode(piece.detected) : undefined;
}

/**
 * The language of the file, from what the believable pieces heard so far, in
 * order. Undefined while one more piece is needed. Romanian is the usual case and
 * is taken at once; anything else needs a second piece, which then decides: it
 * either agrees, or says Romanian, or is the later of two foreign guesses.
 */
export function settleLanguage(heard: string[], pieces: number): string | undefined {
  if (heard[0] === "ro" || pieces === 1) return heard[0];
  return heard[1];
}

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

export type TranscribeOptions = {
  /**
   * Tries per piece when the network or the API fails for a moment. 3 for a live
   * review; more for a long video, where a new start pays for every piece again.
   */
  attempts?: number;
  /**
   * A folder where the answer of every piece is kept. A run that was cut off
   * (network, Ctrl+C) asks the API only for the pieces it does not have yet. The
   * caller deletes the folder when the transcript is saved.
   */
  keep?: string;
};

const model = () => process.env.TRANSCRIBE_MODEL || "whisper-1";

/** The same audio asked in the same way gives the same answer. */
export function pieceKey(
  audio: Uint8Array,
  names: string[],
  language: string | undefined,
  modelName: string,
): string {
  return createHash("sha256")
    .update(audio)
    .update(`\0${JSON.stringify([names, language ?? null, modelName])}`)
    .digest("hex");
}

/**
 * The answer kept in `dir` under `key`, or a new one from `ask`, which is then
 * kept. Keeping is a help only: a folder that cannot be read or written changes
 * nothing, and without `dir` nothing is kept.
 */
export async function remembered<T>(
  dir: string | undefined,
  key: string,
  ask: () => Promise<T>,
): Promise<T> {
  if (!dir) return ask();
  const file = path.join(dir, `${key}.json`);
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    // Not there yet, or cut off while it was written.
  }
  const answer = await ask();
  try {
    await mkdir(dir, { recursive: true });
    // Written beside and renamed, so a stop in the middle leaves no half answer.
    await writeFile(`${file}.part`, JSON.stringify(answer));
    await rename(`${file}.part`, file);
  } catch {
    // The transcript is good without it.
  }
  return answer;
}

/**
 * Speech to text for a video or audio file. `names` are spellings the model should
 * know, for example the artist and the track. Without `language` (an ISO 639-1
 * code) the pieces go one at a time until the language is settled, then the rest
 * follow in parallel. No piece keeps a language of its own.
 */
export async function transcribe(
  file: string,
  names: string[] = [],
  language?: string,
  { attempts = 3, keep }: TranscribeOptions = {},
): Promise<Transcript> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "clipescu-audio-"));
  try {
    await ffmpeg(
      ["-i", path.resolve(file), "-vn", "-ac", "1", "-ar", "16000", "-b:a", "64k", "audio.mp3"],
      dir,
    );
    const audio = path.join(dir, "audio.mp3");
    const silences = await findSilences(audio);
    const points = cutPoints(await probeDuration(audio), silences);

    // TRANSCRIBE_LANGUAGE in .env.local is the switch for a night when detection is wrong.
    let spoken = language || process.env.TRANSCRIBE_LANGUAGE || undefined;
    const parts: Transcript[] = [];
    const queue = [...points.entries()];
    const transcribePiece = async ([index, offset]: [number, number]): Promise<Piece> => {
      const piece = `piece${index}.mp3`;
      const until = points[index + 1];
      const range = ["-ss", String(offset), ...(until ? ["-to", String(until)] : [])];
      await ffmpeg([...range, "-i", "audio.mp3", "-b:a", "64k", piece], dir);
      const audio = await readFile(path.join(dir, piece));
      const asked = spoken;
      const part = await remembered(keep, pieceKey(audio, names, asked, model()), () =>
        callApi(audio, names, asked, attempts),
      );
      const shift = <T extends { start: number; end: number }>(value: T): T => ({
        ...value,
        start: value.start + offset,
        end: value.end + offset,
      });
      parts[index] = { segments: part.segments.map(shift), words: part.words.map(shift) };
      return part;
    };
    // Until the language is known the pieces go one at a time. Left alone, each
    // piece would guess, and one with little speech guesses wrong.
    if (!spoken) {
      const guesses: (string | undefined)[] = [];
      const heard: string[] = [];
      let settled: string | undefined;
      while (!settled && queue.length) {
        const part = await transcribePiece(queue.shift()!);
        guesses.push(languageCode(part.detected));
        const code = heardLanguage(part);
        if (code) heard.push(code);
        settled = settleLanguage(heard, points.length);
      }
      // No second piece to confirm it: the one that spoke is all there is to go by.
      // Nothing believable at all: Romanian, as before the detection.
      spoken = settled ?? heard[0] ?? "ro";
      // A piece that guessed something else is written in the wrong language: once
      // more, with the others.
      const again = [...points.entries()].filter(
        ([index]) => index < guesses.length && guesses[index] !== spoken,
      );
      queue.unshift(...again);
    }
    const next = async (): Promise<void> => {
      for (let item = queue.shift(); item; item = queue.shift()) await transcribePiece(item);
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
      ...(spoken ? { language: spoken } : {}),
      segments: parts.flatMap((part) => part.segments).map(rounded),
      words: snapToSilences(parts.flatMap((part) => part.words), silences).map(rounded),
    };
  } finally {
    // A leftover temp folder must not hide the real error.
    await rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  }
}

type Piece = { segments: Segment[]; words: Word[]; /** As Whisper names it: "romanian". */ detected?: string };

/** Without `language` Whisper detects it from the first 30 seconds. */
async function callApi(
  audio: Buffer<ArrayBuffer>,
  names: string[],
  language: string | undefined,
  attempts: number,
): Promise<Piece> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new JobError("Lipsește OPENAI_API_KEY din .env.local pe laptopul cu workerul.");

  for (let attempt = 1; ; attempt++) {
    const form = new FormData();
    form.append("file", new Blob([audio], { type: "audio/mpeg" }), "audio.mp3");
    // Only whisper-1 returns word timestamps.
    form.append("model", model());
    if (language) form.append("language", language);
    form.append("response_format", "verbose_json");
    form.append("timestamp_granularities[]", "word");
    form.append("timestamp_granularities[]", "segment");
    // A Romanian prompt would pull other languages, and the detection, towards Romanian.
    const prompt = [
      ...(language === "ro" ? ["Vorbire în română, cu diacritice și punctuație."] : []),
      ...names.map((name) => `${name}.`),
    ].join(" ");
    if (prompt) form.append("prompt", prompt);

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
        const detected = language ? undefined : data.language;
        const segments = (data.segments ?? []).map(({ start, end, text }) => ({
          start,
          end,
          text: text.trim(),
        }));
        return { segments, words: punctuate(data.words ?? [], segments), detected };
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
    if (!temporary || attempt >= attempts) {
      throw new Error(`Transcription failed (${status ?? "network"}): ${reason}`);
    }
    await new Promise((resolve) => setTimeout(resolve, Math.min(attempt, 5) * 2000));
  }
}

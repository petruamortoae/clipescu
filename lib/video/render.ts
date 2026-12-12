import { copyFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Word } from "@/lib/ai/transcribe";
import { buildAss } from "./captions";
import { ffmpeg, probe, videoEncoder } from "./ffmpeg";
import { cutWords, totalLength, type Range } from "./segments";

// The worker runs from the repository root.
const FONT = path.join(
  process.cwd(),
  "node_modules/@expo-google-fonts/outfit/800ExtraBold/Outfit_800ExtraBold.ttf",
);

type RenderInput = {
  sourcePath: string;
  /** Pieces of the source video, in the order they play. */
  segments: Range[];
  /** Words of the whole source, with source times. */
  words: Word[];
  hookText: string;
};

export type RenderedClip = {
  /** Temp folder with the three files. The caller deletes it. */
  dir: string;
  clean: string;
  captioned: string;
  thumbnail: string;
};

/**
 * Cuts one vertical 1080x1920 clip from one or more pieces of the source: a clean
 * file, one with burned captions and hook, and a thumbnail. Both videos come out of a single decode.
 */
export async function renderClip(input: RenderInput): Promise<RenderedClip> {
  const { sourcePath, segments, words, hookText } = input;
  const dir = await mkdtemp(path.join(os.tmpdir(), "clipescu-clip-"));
  try {
    // ffmpeg runs inside the folder: a Windows path like C:\... inside a filter
    // needs three levels of escaping.
    const captions = buildAss(cutWords(words, segments), totalLength(segments), hookText);
    await writeFile(path.join(dir, "captions.ass"), captions, "utf8");
    await copyFile(FONT, path.join(dir, "outfit.ttf"));

    const output = [
      ...(await videoEncoder()),
      // Every clip is uploaded twice over the event's connection, so size matters.
      "-maxrate", "3M", "-bufsize", "6M", "-pix_fmt", "yuv420p", "-g", "60",
      "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2",
      "-movflags", "+faststart",
    ];
    const { hasAudio } = await probe(path.resolve(sourcePath));
    const pieces = segments.flatMap(({ start, end }, i) => {
      const length = end - start;
      // Crops first: scaling the parts nobody sees costs a second per clip.
      const video = `[${i}:v:0]crop='min(iw,ih*9/16)':'min(ih,iw*16/9)',scale=1080:1920,setsar=1,fps=30,format=yuv420p[v${i}]`;
      // The short fades keep the joints from clicking.
      const audio = `[${i}:a:0]aresample=48000,aformat=channel_layouts=stereo,afade=d=0.02,afade=t=out:st=${(length - 0.02).toFixed(3)}:d=0.02[a${i}]`;
      return hasAudio ? [video, audio] : [video];
    });
    const joined = segments.map((_, i) => `[v${i}]${hasAudio ? `[a${i}]` : ""}`).join("");
    const filter = [
      ...pieces,
      `${joined}concat=n=${segments.length}:v=1:a=${hasAudio ? "1[video][audio]" : "0[video]"}`,
      "[video]split=2[clean][raw]",
      "[raw]ass=captions.ass:fontsdir=.[captioned]",
      ...(hasAudio ? ["[audio]asplit=2[sound1][sound2]"] : []),
    ].join(";");
    await ffmpeg(
      [
        ...segments.flatMap(({ start, end }) => [
          "-ss", start.toFixed(3), "-t", (end - start).toFixed(3), "-i", path.resolve(sourcePath),
        ]),
        "-filter_complex", filter,
        "-map", "[clean]", ...(hasAudio ? ["-map", "[sound1]"] : []), ...output, "clean.mp4",
        "-map", "[captioned]", ...(hasAudio ? ["-map", "[sound2]"] : []), ...output, "captioned.mp4",
      ],
      dir,
    );
    // One second in, so the poster carries the hook.
    await ffmpeg(
      ["-ss", "1", "-i", "captioned.mp4", "-frames:v", "1", "-vf", "scale=720:-2", "-q:v", "4", "thumbnail.jpg"],
      dir,
    );
  } catch (error) {
    // A leftover temp folder must not hide the real error.
    await rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
    throw error;
  }

  return {
    dir,
    clean: path.join(dir, "clean.mp4"),
    captioned: path.join(dir, "captioned.mp4"),
    thumbnail: path.join(dir, "thumbnail.jpg"),
  };
}

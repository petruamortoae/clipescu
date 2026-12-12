import { copyFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Word } from "@/lib/ai/transcribe";
import { buildAss } from "./captions";
import { ffmpeg, videoEncoder } from "./ffmpeg";

// The worker runs from the repository root.
const FONT = path.join(
  process.cwd(),
  "node_modules/@expo-google-fonts/outfit/800ExtraBold/Outfit_800ExtraBold.ttf",
);

type RenderInput = {
  sourcePath: string;
  /** Seconds in the source video. */
  start: number;
  end: number;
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
 * Cuts one vertical 1080x1920 clip: a clean file, one with burned captions and
 * hook, and a thumbnail. Both videos come out of a single decode.
 */
export async function renderClip(input: RenderInput): Promise<RenderedClip> {
  const { sourcePath, start, end, words, hookText } = input;
  const dir = await mkdtemp(path.join(os.tmpdir(), "clipescu-clip-"));
  try {
    // ffmpeg runs inside the folder: a Windows path like C:\... inside a filter
    // needs three levels of escaping.
    await writeFile(path.join(dir, "captions.ass"), buildAss(words, start, end, hookText), "utf8");
    await copyFile(FONT, path.join(dir, "outfit.ttf"));

    const output = [
      ...(await videoEncoder()),
      // Every clip is uploaded twice over the event's connection, so size matters.
      "-maxrate", "3M", "-bufsize", "6M", "-pix_fmt", "yuv420p", "-g", "60",
      "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2",
      "-movflags", "+faststart",
    ];
    const filter = [
      // Crops first: scaling the parts nobody sees costs a second per clip.
      "[0:v:0]crop='min(iw,ih*9/16)':'min(ih,iw*16/9)',scale=1080:1920",
      "setsar=1,fps=30,format=yuv420p,split=2[clean][raw];[raw]ass=captions.ass:fontsdir=.[captioned]",
    ].join(",");
    await ffmpeg(
      [
        "-ss", start.toFixed(3), "-t", (end - start).toFixed(3), "-i", path.resolve(sourcePath),
        "-filter_complex", filter,
        "-map", "[clean]", "-map", "0:a:0?", ...output, "clean.mp4",
        "-map", "[captioned]", "-map", "0:a:0?", ...output, "captioned.mp4",
      ],
      dir,
    );
    // One second in, so the poster carries the hook.
    await ffmpeg(
      ["-ss", "1", "-i", "captioned.mp4", "-frames:v", "1", "-vf", "scale=720:-2", "-q:v", "4", "thumbnail.jpg"],
      dir,
    );
  } catch (error) {
    await rm(dir, { recursive: true, force: true });
    throw error;
  }

  return {
    dir,
    clean: path.join(dir, "clean.mp4"),
    captioned: path.join(dir, "captioned.mp4"),
    thumbnail: path.join(dir, "thumbnail.jpg"),
  };
}

import { readFile } from "node:fs/promises";
import path from "node:path";
import { ffmpeg } from "@/lib/video/ffmpeg";

/** Pixels of the long side. Enough to read a logo or a line of text, and cheap. */
const FRAME_HEIGHT = 512;

/** Seconds of `count` frames spread evenly over the video, never the very first or last. */
export function frameTimes(duration: number, count: number): number[] {
  if (!(duration > 0) || count < 1) return [];
  return Array.from(
    { length: count },
    (_, index) => Math.round(((index + 0.5) / count) * duration * 100) / 100,
  );
}

export type Frame = { at: number; image: string };

/**
 * A few small still pictures of a video, as JPEG data URLs. They are written in
 * `dir`, which the caller deletes. Every ffmpeg has ended when this returns or throws.
 */
export async function sampleFrames(
  file: string,
  duration: number,
  dir: string,
  count = 5,
): Promise<Frame[]> {
  const source = path.resolve(file);
  const runs = await Promise.allSettled(
    frameTimes(duration, count).map(async (at, index): Promise<Frame> => {
      const name = `frame${index}.jpg`;
      await ffmpeg(
        ["-ss", String(at), "-i", source, "-frames:v", "1", "-vf", `scale=-2:${FRAME_HEIGHT}`, "-q:v", "6", name],
        dir,
      );
      const bytes = await readFile(path.join(dir, name));
      return { at, image: `data:image/jpeg;base64,${bytes.toString("base64")}` };
    }),
  );
  const frames = runs.flatMap((run) => (run.status === "fulfilled" ? [run.value] : []));
  // One frame that cannot be read (a seek past a broken end) does not hide the others.
  const failure = runs.find((run) => run.status === "rejected");
  if (!frames.length && failure) throw failure.reason;
  return frames;
}

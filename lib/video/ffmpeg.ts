import path from "node:path";
import { JobError } from "@/lib/ai/errors";
import { run } from "./exec";

const ffmpegPath = () => process.env.FFMPEG_PATH || "ffmpeg";

/** ffprobe sits next to ffmpeg. */
function ffprobePath(): string {
  const { dir, base } = path.parse(ffmpegPath());
  return path.join(dir, base.replace(/ffmpeg/i, "ffprobe"));
}

async function start(command: string, args: string[], cwd?: string) {
  try {
    return await run(command, args, { cwd });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new JobError("FFmpeg nu este instalat pe laptopul cu workerul. Verifică FFMPEG_PATH.");
    }
    throw error;
  }
}

/** Runs ffmpeg and throws with its last error lines when it fails. */
export async function ffmpeg(args: string[], cwd?: string): Promise<void> {
  const { code, stderr } = await start(
    ffmpegPath(),
    ["-hide_banner", "-loglevel", "error", "-y", ...args],
    cwd,
  );
  if (code !== 0) {
    throw new Error(`ffmpeg failed (${code}): ${stderr.trim().split("\n").slice(-4).join(" ")}`);
  }
}

export type Silence = { start: number; end: number };

/** Pauses in an audio file. The threshold follows how loud the recording is. */
export async function findSilences(file: string): Promise<Silence[]> {
  const measure = (filter: string) =>
    start(ffmpegPath(), ["-hide_banner", "-nostats", "-i", file, "-af", filter, "-f", "null", "-"]);
  const mean = /mean_volume: (-?[\d.]+) dB/.exec((await measure("volumedetect")).stderr)?.[1];
  const threshold = Math.min(-28, Math.max(-50, Number(mean ?? -22) - 14));
  const { stderr } = await measure(`silencedetect=n=${threshold}dB:d=0.12`);
  return [...stderr.matchAll(/silence_start: (-?[\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)].map(
    ([, from, to]) => ({ start: Math.max(0, Number(from)), end: Number(to) }),
  );
}

export type MediaInfo = {
  duration: number;
  /** As displayed, after rotation metadata. */
  width: number;
  height: number;
  hasAudio: boolean;
};

type ProbeStream = {
  codec_type?: string;
  width?: number;
  height?: number;
  side_data_list?: { rotation?: number }[];
};

/** The file itself is broken, not this machine. */
export class UnreadableVideo extends JobError {
  constructor() {
    super("Fișierul nu este un video valid. Exportă-l din nou ca MP4.");
  }
}

export async function probe(file: string): Promise<MediaInfo> {
  const { code, stdout } = await start(ffprobePath(), [
    "-v", "error", "-print_format", "json", "-show_format", "-show_streams", file,
  ]);
  if (code !== 0) throw new UnreadableVideo();

  const data = JSON.parse(stdout) as { format?: { duration?: string }; streams?: ProbeStream[] };
  const video = data.streams?.find((stream) => stream.codec_type === "video");
  const duration = Number(data.format?.duration);
  if (!video?.width || !video.height || !(duration > 0)) throw new UnreadableVideo();

  const rotation = Math.abs(video.side_data_list?.find((side) => side.rotation)?.rotation ?? 0);
  const turned = rotation % 180 === 90;
  return {
    duration,
    width: turned ? video.height : video.width,
    height: turned ? video.width : video.height,
    hasAudio: data.streams?.some((stream) => stream.codec_type === "audio") ?? false,
  };
}

/** Length of an audio file in seconds. */
export async function probeDuration(file: string): Promise<number> {
  const { stdout } = await start(ffprobePath(), [
    "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file,
  ]);
  return Number(stdout.trim()) || 0;
}

let encoder: Promise<string[]> | undefined;

/** NVENC when this machine has it, otherwise x264. Checked once with a tiny encode. */
export function videoEncoder(): Promise<string[]> {
  encoder ??= ffmpeg([
    "-f", "lavfi", "-i", "color=s=1080x1920:d=0.1", "-c:v", "h264_nvenc", "-f", "null", "-",
  ]).then(
    () => ["-c:v", "h264_nvenc", "-preset", "p4", "-rc", "vbr", "-cq", "26", "-b:v", "0"],
    () => ["-c:v", "libx264", "-preset", "veryfast", "-crf", "24"],
  );
  return encoder;
}

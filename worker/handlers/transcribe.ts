import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { JobError } from "@/lib/ai/errors";
import { MIN_CLIP } from "@/lib/ai/moments";
import { transcribe } from "@/lib/ai/transcribe";
import { probe } from "@/lib/video/ffmpeg";
import type { Json } from "@/types/database";
import { db, must, write } from "../db";
import { getSource } from "../files";
import { removeTemp } from "../temp";

/** Tries per piece of audio: about half a minute of a network that is down. */
const PATIENT_ATTEMPTS = 6;

/** About one short clip of speech. On music alone Whisper invents a few words. */
const MIN_WORDS = 20;

export const sourcePayload = z.object({ source_video_id: z.uuid() });

/** P1.2: audio to text, then the auto_clip job. */
export async function handleTranscribe(payload: Json): Promise<void> {
  const { source_video_id: id } = sourcePayload.parse(payload);
  const source = await must(() =>
    db
      .from("source_videos")
      .select("id, storage_path, transcript, campaigns(artist_name, track_title)")
      .eq("id", id)
      .single(),
  );

  // A run that was cut off after this point does not pay for the transcript twice.
  if (!source.transcript) {
    await write(() => db.from("source_videos").update({ status: "transcribing" }).eq("id", id));

    const file = await getSource(source);
    const info = await probe(file);
    if (info.duration < MIN_CLIP) {
      throw new JobError(`Videoclipul are sub ${MIN_CLIP} secunde. Încarcă unul mai lung.`);
    }
    if (!info.hasAudio) throw new JobError("Videoclipul nu are sunet, deci nu pot alege momente.");

    const { artist_name, track_title } = source.campaigns;
    // The pieces that are already transcribed stay on disk until the transcript is
    // saved: a run that was cut off (network, Ctrl+C) does not pay for them twice.
    const keep = path.join(os.tmpdir(), `clipescu-pieces-${id}`);
    const names = track_title ? [artist_name, track_title] : [artist_name];
    const transcript = await transcribe(file, names, undefined, { attempts: PATIENT_ATTEMPTS, keep });
    if (transcript.words.length < MIN_WORDS) {
      throw new JobError("Nu am găsit destulă vorbire. Încarcă un material în care se vorbește.");
    }
    await write(() =>
      db.from("source_videos").update({ transcript, duration_s: info.duration }).eq("id", id),
    );
    await removeTemp(keep);
  }

  await write(() => db.from("source_videos").update({ status: "transcribed" }).eq("id", id));
  // Safe to repeat: a second auto_clip run finds the clips of the first one.
  await write(() => db.from("jobs").insert({ type: "auto_clip", payload: { source_video_id: id } }));
}

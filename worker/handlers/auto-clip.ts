import { randomUUID } from "node:crypto";
import { JobError } from "@/lib/ai/errors";
import { pickMoments } from "@/lib/ai/moments";
import type { Transcript } from "@/lib/ai/transcribe";
import type { Json } from "@/types/database";
import { renderAndUpload } from "../clips";
import { db, must, write } from "../db";
import { getSource } from "../files";
import { sourcePayload } from "./transcribe";

const PARALLEL_RENDERS = 2;
const CLIP_COLUMNS = "id, campaign_id, start_s, end_s, hook_text, status";

/**
 * P1.3 to P1.6: picks the moments, then cuts them. A second run on the same source
 * continues where the first one stopped: the moments are kept and only the clips
 * that are not finished are cut again.
 */
export async function handleAutoClip(payload: Json): Promise<void> {
  const { source_video_id: id } = sourcePayload.parse(payload);
  const source = await must(() =>
    db
      .from("source_videos")
      .select(
        "id, campaign_id, storage_path, duration_s, transcript, campaigns(artist_name, track_title, description)",
      )
      .eq("id", id)
      .single(),
  );
  const transcript = source.transcript as Transcript | null;
  if (!transcript?.words.length || !source.duration_s) {
    throw new JobError("Materialul nu este transcris încă.");
  }
  await write(() => db.from("source_videos").update({ status: "clipping" }).eq("id", id));

  let clips = await must(() =>
    db.from("library_clips").select(CLIP_COLUMNS).eq("source_video_id", id).eq("origin", "auto"),
  );
  if (clips.length === 0) {
    const moments = await pickMoments({
      words: transcript.words,
      duration: Number(source.duration_s),
      artist: source.campaigns.artist_name,
      track: source.campaigns.track_title,
      description: source.campaigns.description,
    });
    if (moments.length === 0) {
      throw new JobError("Nu am găsit momente potrivite, de 15 până la 45 de secunde, în material.");
    }
    // Ids are made here, so repeating the write after a lost answer adds nothing.
    const rows = moments.map(({ start, end, ...texts }) => ({
      ...texts,
      id: randomUUID(),
      campaign_id: source.campaign_id,
      source_video_id: id,
      origin: "auto" as const,
      status: "processing" as const,
      start_s: start,
      end_s: end,
    }));
    clips = await must(() => db.from("library_clips").upsert(rows).select(CLIP_COLUMNS));
  }

  const todo = clips.filter((clip) => ["pending", "processing", "failed"].includes(clip.status));
  if (todo.length > 0) {
    const ids = todo.map((clip) => clip.id);
    await write(() => db.from("library_clips").update({ status: "processing" }).in("id", ids));
  }
  const file = await getSource(source);
  let failed = 0;
  const queue = todo.sort((a, b) => Number(a.start_s) - Number(b.start_s));
  const cutNext = async (): Promise<void> => {
    for (let clip = queue.shift(); clip; clip = queue.shift()) {
      try {
        const paths = await renderAndUpload(clip, file, transcript.words);
        await write(() =>
          db.from("library_clips").update({ ...paths, status: "ready" }).eq("id", clip.id),
        );
        console.log(`  clip ${clip.start_s}-${clip.end_s} s ready`);
      } catch (error) {
        failed++;
        console.error(`  clip ${clip.id} failed:`, error);
        await db.from("library_clips").update({ status: "failed" }).eq("id", clip.id);
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_RENDERS }, cutNext));
  if (failed > 0) {
    throw new JobError(`Nu am putut tăia ${failed} din ${clips.length} clipuri. Încearcă din nou.`);
  }

  await write(() => db.from("source_videos").update({ status: "ready" }).eq("id", id));
  // A campaign that is already live stays live: library_review would take it off
  // the marketplace. Its new clips wait for approval with status "ready".
  await write(() =>
    db
      .from("campaigns")
      .update({ status: "library_review" })
      .eq("id", source.campaign_id)
      .eq("status", "draft"),
  );
}

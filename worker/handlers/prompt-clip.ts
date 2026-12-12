import { z } from "zod";
import { findCollage } from "@/lib/ai/moments";
import type { Transcript } from "@/lib/ai/transcribe";
import { clipSegments, totalLength } from "@/lib/video/segments";
import type { Json } from "@/types/database";
import { renderAndUpload } from "../clips";
import { db, must, write } from "../db";
import { getSource } from "../files";

const MAX_REQUEST = 500;

export const clipPayload = z.object({ library_clip_id: z.uuid() });

/**
 * P2.3: cuts the clip a clipper asked for and approves it: a collage of moments from
 * the source video, nothing else. It runs live on stage,
 * so the video is fetched while the model reads the transcript.
 */
export async function handlePromptClip(payload: Json): Promise<void> {
  const { library_clip_id: id } = clipPayload.parse(payload);
  const [clip] = await must(() =>
    db
      .from("library_clips")
      .select(
        `id, campaign_id, source_video_id, prompt, status, start_s, end_s, segments, hook_text, path_clean,
         source_videos(id, storage_path, duration_s, transcript),
         campaigns(artist_name, track_title, description)`,
      )
      .eq("id", id)
      .eq("origin", "prompt"),
  );
  if (!clip) return;
  // Any clipper can queue this job again, so a finished clip is left alone. One
  // without its clean version was cut off during the last upload.
  const delivered = !["pending", "processing", "failed"].includes(clip.status);
  if (delivered && (clip.path_clean || clip.start_s === null)) return;

  const source = clip.source_videos;
  const transcript = source.transcript as Transcript | null;
  if (!transcript?.words.length || !source.duration_s) {
    return refuse(id, "Filmarea campaniei nu e pregătită încă. Încearcă peste câteva minute.");
  }
  const request = clip.prompt?.trim().slice(0, MAX_REQUEST);
  if (!request) return refuse(id, "Scrie ce fel de clip vrei, de exemplu: un moment amuzant.");

  // A run that was cut off after the choice continues with the render. Only the
  // worker sets "processing": a clipper can insert nothing but "pending".
  const chosen = clip.status === "processing" && clip.start_s !== null;
  let cut = delivered || chosen ? clip : null;
  if (!cut) {
    await write(() =>
      db
        .from("library_clips")
        .update({
          status: "processing",
          start_s: null,
          end_s: null,
          segments: null,
          pick_reason: null,
          path_clean: null,
          path_captioned: null,
          thumbnail_path: null,
        })
        .eq("id", id),
    );
  }

  const file = getSource(source);
  // Awaited below, after the model. Until then a failure must not stop the process.
  file.catch(() => {});

  if (!cut) {
    const others = (
      await must(() =>
        db
          .from("library_clips")
          .select("start_s, end_s, segments, title, status")
          .eq("source_video_id", source.id)
          .in("status", ["approved", "hidden"]),
      )
    ).map((other) => ({
      segments: clipSegments(other),
      title: other.title ?? "clip",
      status: other.status,
    }));
    const found = await findCollage({
      words: transcript.words,
      duration: Number(source.duration_s),
      artist: clip.campaigns.artist_name,
      track: clip.campaigns.track_title,
      description: clip.campaigns.description,
      request,
      taken: others.filter((other) => other.status === "approved"),
      hidden: others.filter((other) => other.status === "hidden").flatMap((other) => other.segments),
    });
    if (!found.collage) return refuse(id, found.reason);
    const { segments, ...texts } = found.collage;
    const choice = {
      ...texts,
      start_s: segments[0].start,
      end_s: segments.at(-1)!.end,
      segments: segments.map(({ start, end }) => [start, end]),
    };
    await write(() => db.from("library_clips").update(choice).eq("id", id));
    cut = { ...clip, ...choice };
    const cuts = segments.map(({ start, end }) => `${start}-${end}`).join(", ");
    console.log(`  ${totalLength(segments).toFixed(1)} s from ${cuts}: ${texts.title}`);
  }

  const { path_clean } = await renderAndUpload(cut, await file, transcript.words, async (paths) => {
    // By now the company may have hidden a delivered clip.
    if (delivered) return;
    await write(() =>
      db.from("library_clips").update({ ...paths, status: "approved" }).eq("id", id),
    );
    console.log("  approved");
  });
  await write(() => db.from("library_clips").update({ path_clean }).eq("id", id));
}

/** The clipper reads `pick_reason` and can ask again. The job itself did its work. */
async function refuse(id: string, reason: string): Promise<void> {
  console.log(`  no clip: ${reason}`);
  await write(() =>
    db.from("library_clips").update({ status: "failed", pick_reason: reason }).eq("id", id),
  );
}

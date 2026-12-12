import { z } from "zod";
import { findCollage } from "@/lib/ai/moments";
import type { Transcript } from "@/lib/ai/transcribe";
import { clipSegments, totalLength } from "@/lib/video/segments";
import type { Json } from "@/types/database";
import { renderAndUpload } from "../clips";
import { db, must, write } from "../db";
import { getSource } from "../files";
import { dayStart, PROMPT_ATTEMPT_LIMIT, PROMPT_LIMIT, withoutPromo } from "../limits";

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
        `id, campaign_id, source_video_id, requested_by, prompt, status, start_s, end_s, segments, hook_text, path_clean,
         source_videos(id, storage_path, duration_s, transcript),
         campaigns(artist_name, track_title, description)`,
      )
      .eq("id", id)
      .eq("origin", "prompt"),
  );
  if (!clip) return;
  // Any clipper can queue this job again, for any clip. A failed request stays
  // failed, or every such job would be a free call to the model: "Reîncearcă" of
  // the group admin sets it to "pending" first.
  if (clip.status === "failed") return;
  // A finished clip is left alone. One without its clean version was cut off
  // during the last upload.
  const delivered = !["pending", "processing"].includes(clip.status);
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
    // From here on the request costs money.
    const over = await overLimit(clip);
    if (over) return refuse(id, over);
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
    // The hook is burned into a clip that is approved without a person looking. A
    // stray link, @handle or hashtag is cut out: the model was already paid.
    const title = withoutPromo(texts.title);
    const hook_text = withoutPromo(texts.hook_text);
    if (title === null || hook_text === null) {
      return refuse(
        id,
        "Titlul și textul de pe clip nu pot conține linkuri, @conturi sau hashtaguri. Scrie cererea fără ele.",
      );
    }
    const choice = {
      ...texts,
      title,
      hook_text,
      start_s: segments[0].start,
      end_s: segments.at(-1)!.end,
      segments: segments.map(({ start, end }) => [start, end]),
    };
    await write(() => db.from("library_clips").update(choice).eq("id", id));
    cut = { ...clip, ...choice };
    const cuts = segments.map(({ start, end }) => `${start}-${end}`).join(", ");
    console.log(`  ${totalLength(segments).toFixed(1)} s from ${cuts}: ${title}`);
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

const DELIVERED = ["ready", "approved", "hidden"];

/**
 * The reason, for the clipper, when this request is one too many today. The day is
 * the one in Bucharest. Attempts are counted by the jobs the worker started, not
 * by `created_at` of the request, which the clipper writes.
 */
async function overLimit(clip: {
  id: string;
  campaign_id: string;
  requested_by: string | null;
}): Promise<string | null> {
  const requester = clip.requested_by;
  if (!requester) return null;
  const start = dayStart(new Date());
  const [mine, started] = await Promise.all([
    must(() =>
      db
        .from("library_clips")
        .select("id, status, created_at")
        .eq("campaign_id", clip.campaign_id)
        .eq("requested_by", requester)
        .eq("origin", "prompt")
        .order("created_at", { ascending: false })
        .limit(200),
    ),
    must(() =>
      db
        .from("jobs")
        .select("payload")
        .eq("type", "prompt_clip")
        .gte("started_at", start)
        .order("started_at", { ascending: false })
        .limit(1000),
    ),
  ]);
  const delivered = mine.filter(
    (other) =>
      other.id !== clip.id &&
      DELIVERED.includes(other.status) &&
      Date.parse(other.created_at ?? "") >= Date.parse(start),
  );
  if (delivered.length >= PROMPT_LIMIT) return `Ai folosit cele ${PROMPT_LIMIT} cereri de azi.`;

  // This job is among them: the worker started it a moment ago.
  const ids = new Set(mine.map((other) => other.id));
  const attempts = started.filter(({ payload }) => {
    // Postgres reads a uuid in any case, so a payload in capitals is the same clip.
    const target = clipPayload.safeParse(payload).data?.library_clip_id.toLowerCase();
    return target !== undefined && ids.has(target);
  });
  if (attempts.length > PROMPT_ATTEMPT_LIMIT) {
    return `Ai făcut ${PROMPT_ATTEMPT_LIMIT} încercări azi. Revino mâine.`;
  }
  return null;
}

/** The clipper reads `pick_reason` and can ask again. The job itself did its work. */
async function refuse(id: string, reason: string): Promise<void> {
  console.log(`  no clip: ${reason}`);
  await write(() =>
    db.from("library_clips").update({ status: "failed", pick_reason: reason }).eq("id", id),
  );
}

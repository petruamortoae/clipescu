import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { sampleFrames } from "@/lib/ai/frames";
import { transcribe, type Transcript, type Word } from "@/lib/ai/transcribe";
import { onSubmissionReviewed } from "@/lib/points/hooks";
import { judge, judgeFrames, PICTURE_MS, withVisual, within, type Visual } from "@/lib/review/judge";
import { matchWords, MAX_SAME, MIN_MATCH, sameness, type Match } from "@/lib/review/match";
import {
  checkAdLabel, checkCredits, checkFormat, decide, MAX_SECONDS, parseVerdict, TRACK_LABEL,
  type Span, type VerdictRow,
} from "@/lib/review/rules";
import { probe, UnreadableVideo, type MediaInfo } from "@/lib/video/ffmpeg";
import { clipSegments } from "@/lib/video/segments";
import type { Json } from "@/types/database";
import { db, must, write } from "../db";
import { downloadFile, MissingFile } from "../files";
import { stoppingSoon } from "../stop";
import { removeTemp } from "../temp";

/** Fewer words cannot tell where a clip comes from. Music alone gives a few. */
const MIN_WORDS = 10;
/** Whisper finishes a sentence that is cut off at the end with words nobody said. */
const INVENTED_WORDS = 3;
/** Much too long is rejected anyway, so it is not worth a transcription. */
const MAX_TRANSCRIBED = MAX_SECONDS * 3;

export const submissionPayload = z.object({ submission_id: z.uuid() });

const loadSubmission = (id: string) =>
  must(() =>
    db
      .from("submissions")
      .select(
        `id, campaign_id, clipper_id, storage_path, caption, status, verdict, is_original,
         campaigns(artist_name, track_title),
         library_clips(campaign_id, moment_type, hook_type)`,
      )
      .eq("id", id),
  );
type Submission = Awaited<ReturnType<typeof loadSubmission>>[number];

/** P3.1: checks the seven rules on the clipper's final version. Target: 30 seconds. */
export async function handleReviewSubmission(payload: Json): Promise<void> {
  const { submission_id: id } = submissionPayload.parse(payload);
  const [submission] = await loadSubmission(id);
  if (!submission) return;

  // Any clipper can queue this job again. A decision stays; only the points run
  // again, in case the worker stopped between the two. They never count twice.
  if (!["uploaded", "reviewing"].includes(submission.status)) {
    if (submission.verdict && ["approved", "rejected"].includes(submission.status)) {
      await awardPoints(id);
    }
    return;
  }
  await write(() => db.from("submissions").update({ status: "reviewing" }).eq("id", id));

  const { verdict, info } = await review(submission);
  const outcome = decide(verdict);
  // The clipper chose the library clip, so it may be one of another campaign.
  const clip = submission.library_clips;
  const own = clip?.campaign_id === submission.campaign_id ? clip : null;
  await write(() =>
    db
      .from("submissions")
      .update({
        ...outcome,
        verdict,
        // Decided later by a person when the clip goes to human review.
        first_pass: outcome.status === "human_review" ? null : outcome.status === "approved",
        length_s: info ? Math.round(info.duration * 10) / 10 : null,
        moment_type: own?.moment_type ?? null,
        hook_type: own?.hook_type ?? null,
      })
      .eq("id", id)
      .eq("status", "reviewing"),
  );
  console.log(`  ${outcome.status}: ${outcome.verdict_reason}`);
  await awardPoints(id);
}

/** The network may drop for a moment. Points never count twice, so this can run again. */
async function awardPoints(id: string, attempts = 4): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await onSubmissionReviewed(id);
    } catch (error) {
      if (attempt >= attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
    }
  }
}

async function review(submission: Submission) {
  const { artist_name: artist, track_title: track } = submission.campaigns;
  const rows: VerdictRow[] = [
    checkCredits(submission.caption, artist, track),
    checkAdLabel(submission.caption),
  ];

  const dir = await mkdtemp(path.join(os.tmpdir(), "clipescu-review-"));
  try {
    const file = path.join(dir, "clip.mp4");
    let info: MediaInfo;
    try {
      // The clipper wrote this path. It may only point into their own folder.
      const folder = `${submission.campaign_id}/${submission.clipper_id}/`;
      if (!submission.storage_path?.startsWith(folder)) throw new MissingFile();
      await downloadFile("submissions", submission.storage_path, file);
      info = await probe(file);
    } catch (error) {
      // Ctrl+C ends ffprobe too: that is not an unreadable video. The job runs again.
      if (await stoppingSoon()) throw error;
      if (!(error instanceof MissingFile || error instanceof UnreadableVideo)) throw error;
      rows.push({ rule: "format", pass: false, detail: error.message });
      return { verdict: parseVerdict(rows), info: null };
    }

    rows.push(checkFormat(info));
    if (info.duration <= MAX_TRANSCRIBED) {
      // A clip that is rejected anyway comes back corrected and is looked at then.
      const rejected = rows.some((row) => row.pass === false);
      // The picture is looked at while the sound is transcribed, and never holds the
      // answer back: after PICTURE_MS the review goes on as if nobody had looked.
      const [heard, seen] = await Promise.allSettled([
        submission.is_original
          ? checkOriginal(submission, file, info)
          : checkSpeech(submission, file, info),
        rejected
          ? null
          : within(PICTURE_MS, null, (signal) => checkPicture(submission, file, info, dir, signal)),
      ]);
      // The sound has ended by now. A look at the picture that ran out of time may
      // still cut a frame for a moment: removeTemp tries the folder again later.
      if (heard.status === "rejected") throw heard.reason;
      if (seen.status === "rejected") throw seen.reason;
      rows.push(...withVisual(heard.value, seen.value));
    }
    return { verdict: parseVerdict(rows), info };
  } finally {
    await removeTemp(dir);
  }
}

/**
 * Sound and caption cannot see a logo, a sticker or a slogan put on the picture.
 * One AI call on a few frames, for the rule `banned` only. Without an answer
 * (network, OpenAI, a frame that cannot be cut, the deadline of `signal`) the
 * review goes on as without it.
 */
async function checkPicture(
  submission: Submission,
  file: string,
  info: MediaInfo,
  dir: string,
  signal: AbortSignal,
): Promise<Visual | null> {
  const { artist_name: artist, track_title: track } = submission.campaigns;
  try {
    const frames = await sampleFrames(file, info.duration, dir);
    // Too late already: the model is not paid for an answer nobody waits for.
    if (!frames.length || signal.aborted) return null;
    return await judgeFrames({ artist, track, original: submission.is_original, frames, signal });
  } catch (error) {
    if (signal.aborted) {
      console.error("  the look at the picture took too long, the review went on without it");
      return null;
    }
    // Ctrl+C ends ffmpeg too. The job goes back in the queue and looks again.
    if (await stoppingSoon()) throw error;
    console.error("  no look at the picture:", error);
    return null;
  }
}

/** The rule a person of the company decides on an original clip: is the track heard? */
const originalRow = (artist: string, track: string | null): VerdictRow => ({
  rule: "from_material",
  label: TRACK_LABEL,
  pass: null,
  detail: track
    ? `Clip original. Echipa confirmă că se aude piesa „${track}”.`
    : `Clip original. Echipa confirmă că se aude muzica ${artist}.`,
});

/**
 * An original clip (UGC) is filmed by the clipper, so it is not compared with the
 * campaign material. Nothing here can hear a song, so a person of the company
 * confirms the track. The AI still reads the speech and the caption for banned content.
 */
async function checkOriginal(
  submission: Submission,
  file: string,
  info: MediaInfo,
): Promise<VerdictRow[]> {
  const { artist_name: artist, track_title: track } = submission.campaigns;
  const heard = (pass: boolean | null, detail: string): VerdictRow => ({
    rule: "from_material", label: TRACK_LABEL, pass, detail,
  });
  if (!info.hasAudio) {
    return [heard(false, "Clipul nu are sunet. Într-un clip original trebuie să se audă piesa campaniei.")];
  }

  let words: Word[] = [];
  {
    try {
      const names = track ? [artist, track] : [artist];
      words = (await transcribe(file, names, await campaignLanguage(submission.campaign_id))).words;
    } catch (error) {
      if (await stoppingSoon()) throw error;
      console.error("  no transcript:", error);
    }
  }

  // The clipper chose "original". A cut from the campaign material does not skip its rules that way.
  if (words.length >= MIN_WORDS) {
    const found = await findInSources(submission.campaign_id, words);
    if (found && found.match.share >= MIN_MATCH) {
      return [heard(false, "Clipul pare tăiat din filmarea campaniei. Trimite-l ca „Tăiat din materialul campaniei”.")];
    }
  }

  const rows: VerdictRow[] = [
    originalRow(artist, track),
    { rule: "duplicate", pass: true, detail: "Clip original, nu e tăiat din filmare." },
    { rule: "meaning", pass: true, detail: "Clip original, fără replici tăiate din filmare." },
  ];
  try {
    const judged = await judge({
      artist, track, caption: submission.caption, clip: words, source: null, original: true,
    });
    // The lyrics are heard as speech. A person watches the clip anyway and decides.
    rows.push(...judged.filter((row) => row.rule === "banned")
      .map((row) => (row.pass === false ? { ...row, pass: null } : row)));
  } catch (error) {
    console.error("  no answer from OpenAI:", error);
  }
  return rows;
}

/**
 * The rules that need to know what is said. When OpenAI does not answer,
 * the rule stays undecided and a person looks at the clip, instead of a failed job.
 */
async function checkSpeech(
  submission: Submission,
  file: string,
  info: MediaInfo,
): Promise<VerdictRow[]> {
  const { artist_name: artist, track_title: track } = submission.campaigns;
  const undecided = (detail: string): VerdictRow => ({ rule: "from_material", pass: null, detail });

  let words: Word[] = [];
  if (info.hasAudio) {
    try {
      const names = track ? [artist, track] : [artist];
      words = (await transcribe(file, names, await campaignLanguage(submission.campaign_id))).words;
    } catch (error) {
      // Ctrl+C ends ffmpeg too. The job goes back in the queue, not to a person.
      if (await stoppingSoon()) throw error;
      console.error("  no transcript:", error);
      return [undecided("Nu am putut asculta clipul automat.")];
    }
  }

  const rows: VerdictRow[] = [];
  let source: { words: Word[]; spans: Span[] } | null = null;
  if (words.length < MIN_WORDS) {
    rows.push(undecided("Nu am auzit destulă vorbire ca să recunosc filmarea."));
  } else {
    const found = await findInSources(submission.campaign_id, words);
    if (!found) {
      rows.push(undecided("Campania nu are încă o filmare cu care să compar."));
    } else {
      const { match, id, sourceWords } = found;
      const percent = Math.round(match.share * 100);
      const pass = match.share >= MIN_MATCH;
      rows.push({
        rule: "from_material",
        pass,
        detail: pass
          ? `${percent}% din ce se aude e în filmarea campaniei.`
          : `Clipul nu pare din materialul campaniei: doar ${percent}% din ce se aude e în filmare.`,
        match: pass ? { source_video_id: id, spans: match.spans } : undefined,
      });
      if (pass) {
        source = { words: sourceWords, spans: match.spans };
        rows.push(await checkDuplicate(submission, id, match.spans));
        if (words.length - match.until <= INVENTED_WORDS) words = words.slice(0, match.until);
      }
    }
  }

  try {
    rows.push(...(await judge({ artist, track, caption: submission.caption, clip: words, source })));
  } catch (error) {
    console.error("  no answer from OpenAI:", error);
  }
  return rows;
}

/**
 * The language of the campaign's videos, so a short clip with little speech is not
 * heard as another language. Undefined (the clip decides alone) when there is no
 * transcript yet or the videos differ.
 */
async function campaignLanguage(campaignId: string): Promise<string | undefined> {
  const sources = await must(() =>
    db
      .from("source_videos")
      .select("language:transcript->>language")
      .eq("campaign_id", campaignId)
      .not("transcript", "is", null),
  );
  // Transcripts made before the language was detected are Romanian.
  const languages = new Set(sources.map((source) => source.language ?? "ro"));
  return languages.size === 1 ? [...languages][0] : undefined;
}

/** The video of the campaign that says most of what the clip says. */
async function findInSources(campaignId: string, words: Word[]) {
  const sources = await must(() =>
    db
      .from("source_videos")
      .select("id, transcript")
      .eq("campaign_id", campaignId)
      .not("transcript", "is", null),
  );
  let best: { id: string; match: Match; sourceWords: Word[] } | null = null;
  for (const { id, transcript } of sources) {
    const sourceWords = (transcript as Transcript).words;
    const match = matchWords(words, sourceWords);
    if (!best || match.share > best.match.share) best = { id, match, sourceWords };
  }
  return best;
}

/** Against the approved clips of the same clipper in the same campaign. */
async function checkDuplicate(
  submission: Submission,
  sourceId: string,
  spans: Span[],
): Promise<VerdictRow> {
  const approved = await must(() =>
    db
      .from("submissions")
      .select("verdict, library_clips(source_video_id, start_s, end_s, segments)")
      .eq("campaign_id", submission.campaign_id)
      .eq("clipper_id", submission.clipper_id)
      .in("status", ["approved", "posted"])
      .neq("id", submission.id),
  );
  const same = approved.some(({ verdict, library_clips: clip }) => {
    const match = parseVerdict(verdict).find((row) => row.match)?.match;
    if (match) return match.source_video_id === sourceId && sameness(match.spans, spans) > MAX_SAME;
    // A post that was never reviewed (demo data): the library clip it started from.
    if (clip?.source_video_id !== sourceId) return false;
    const pieces = clipSegments(clip).map(({ start, end }): Span => [start, end]);
    return sameness(pieces, spans) > MAX_SAME;
  });
  return {
    rule: "duplicate",
    pass: !same,
    detail: same
      ? "Ai deja un clip aprobat din același moment. Alege altă parte din filmare."
      : "Nu ai alt clip aprobat din același moment.",
  };
}

/**
 * The job failed, usually because the network was down for too long. A clip never
 * waits without an answer: a person checks it.
 */
export async function sendToHuman(payload: Json): Promise<void> {
  const { submission_id: id } = submissionPayload.parse(payload);
  const [submission] = await loadSubmission(id);
  const verdict = parseVerdict(
    submission?.is_original
      ? [originalRow(submission.campaigns.artist_name, submission.campaigns.track_title)]
      : null,
  );
  await write(
    () =>
      db
        .from("submissions")
        .update({ ...decide(verdict), verdict })
        .eq("id", id)
        .in("status", ["uploaded", "reviewing"]),
    Infinity,
  );
}

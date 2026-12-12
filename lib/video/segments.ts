import { z } from "zod";
import type { Word } from "@/lib/ai/transcribe";
import type { Json } from "@/types/database";

/** One piece of the source video, in seconds. */
export type Range = { start: number; end: number };

const saved = z.array(z.tuple([z.number(), z.number()])).min(1);

type CutColumns = {
  start_s: number | null;
  end_s: number | null;
  segments?: Json | null;
};

/**
 * The pieces of the source a library clip is made of, in order. A collage has
 * them in `segments`; any other clip is the one piece from start to end.
 */
export function clipSegments(clip: CutColumns): Range[] {
  const pieces = saved.safeParse(clip.segments);
  if (pieces.success) return pieces.data.map(([start, end]) => ({ start, end }));
  if (clip.start_s === null || clip.end_s === null) return [];
  return [{ start: Number(clip.start_s), end: Number(clip.end_s) }];
}

export const totalLength = (segments: Range[]) =>
  segments.reduce((sum, { start, end }) => sum + end - start, 0);

/** `joint` marks the first word of a new piece: a caption never runs over a cut. */
export type CutWord = Word & { joint?: true };

/** The words heard in the pieces, with times in the finished clip. */
export function cutWords(words: Word[], segments: Range[]): CutWord[] {
  const result: CutWord[] = [];
  let offset = 0;
  for (const { start, end } of segments) {
    let joint = result.length > 0;
    for (const word of words) {
      // By the middle of the word, so neighbours cut at the edge do not flash.
      const middle = (word.start + word.end) / 2;
      if (middle <= start || middle >= end) continue;
      result.push({
        word: word.word,
        start: offset + Math.max(word.start, start) - start,
        end: offset + Math.min(word.end, end) - start,
        ...(joint && { joint }),
      });
      joint = false;
    }
    offset += end - start;
  }
  return result;
}

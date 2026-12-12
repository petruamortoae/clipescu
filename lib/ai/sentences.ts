import type { Silence } from "@/lib/video/ffmpeg";
import type { Segment, Word } from "./transcribe";

export type Sentence = { start: number; end: number; text: string };

/** Longer stretches without a full stop are cut at their longest pause. */
const MAX_SENTENCE = 14;

const ENDS_SENTENCE = /[.!?…]["”»')]*$/;
const letters = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Whisper returns words without punctuation; the punctuation is only in the segment
 * text. This puts it back on the words, by matching the two letter by letter, so
 * sentence ends get exact word times. Words split at a hyphen ("s", "a") become one
 * again ("s-a"). It also drops empty words and fixes times that go backwards.
 */
export function punctuate(words: Word[], segments: Segment[]): Word[] {
  const clean: Word[] = [];
  for (const { word, start, end } of words) {
    if (!letters(word)) continue;
    const from = Math.max(start, clean.at(-1)?.start ?? 0);
    clean.push({ word: word.trim(), start: from, end: Math.max(end, from) });
  }

  const tokens = segments.flatMap((segment) => segment.text.split(/\s+/)).filter(letters);
  const result: Word[] = [];
  let at = 0;
  for (const token of tokens) {
    const wanted = letters(token);
    // The two lists can drift apart by a few words. Look a little ahead.
    for (let from = at; from < Math.min(at + 8, clean.length); from++) {
      let joined = "";
      let to = from;
      while (to < clean.length && joined.length < wanted.length) joined += letters(clean[to++].word);
      if (joined !== wanted) continue;
      result.push(...clean.slice(at, from));
      result.push({ word: token, start: clean[from].start, end: clean[to - 1].end });
      at = to;
      break;
    }
  }
  return [...result, ...clean.slice(at)];
}

/** How far, in seconds, a word time may be from the real pause. */
const SNAP = 0.6;

/**
 * Whisper word times can be off by half a second around a full stop. This moves
 * the end of a sentence and the start of the next one to the pause between them,
 * so a clip never starts or ends in the middle of a word.
 */
export function snapToSilences(words: Word[], silences: Silence[]): Word[] {
  const result = words.map((word) => ({ ...word }));
  for (let i = 0; i < result.length - 1; i++) {
    const before = result[i];
    const after = result[i + 1];
    if (!ENDS_SENTENCE.test(before.word)) continue;
    const pause = silences
      .filter(
        ({ start, end }) =>
          end > before.end - SNAP &&
          start < after.start + SNAP &&
          // Never past the neighbouring words.
          start > before.start &&
          end < after.end,
      )
      .sort((a, b) => b.end - b.start - (a.end - a.start))[0];
    if (!pause) continue;
    before.end = pause.start;
    after.start = pause.end;
  }
  return result;
}

/** Full sentences with exact times, built from punctuated words. */
export function toSentences(words: Word[]): Sentence[] {
  const groups: Word[][] = [[]];
  for (const word of words) {
    groups.at(-1)!.push(word);
    if (ENDS_SENTENCE.test(word.word)) groups.push([]);
  }
  return groups
    .filter((group) => group.length > 0)
    .flatMap(splitLong)
    .map((group) => ({
      start: group[0].start,
      end: group.at(-1)!.end,
      text: group.map((word) => word.word).join(" "),
    }));
}

function splitLong(group: Word[]): Word[][] {
  if (group.at(-1)!.end - group[0].start <= MAX_SENTENCE || group.length < 4) return [group];
  let cut = 1;
  let best = -1;
  for (let i = 1; i < group.length; i++) {
    // A pause, a comma and the middle of the stretch make the least harmful cut.
    const pause = Math.max(0, group[i].start - group[i - 1].end);
    const comma = /[,;:]$/.test(group[i - 1].word) ? 0.4 : 0;
    const middle = 0.3 * (1 - Math.abs(i / group.length - 0.5) * 2);
    if (pause + comma + middle > best) {
      best = pause + comma + middle;
      cut = i;
    }
  }
  return [...splitLong(group.slice(0, cut)), ...splitLong(group.slice(cut))];
}

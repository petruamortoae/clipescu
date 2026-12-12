import type { Word } from "@/lib/ai/transcribe";
import { fold, type Span } from "./rules";

/** Share of the clip's words that must come from the source, in the same order. */
export const MIN_MATCH = 0.6;
/** Clips that share more than this are the same clip. */
export const MAX_SAME = 0.8;

/**
 * Only words in a row count. In a long source, the common words of any other
 * Romanian text ("și", "de", "nu") also appear in the right order.
 */
const MIN_RUN = 3;
/** Shorter holes are words the transcription heard differently. */
const MAX_HOLE = 2;

const plain = (words: Word[]) =>
  words.map(({ word }) => fold(word).replace(/[^\p{L}\p{N}]/gu, ""));

/** The same word, also when one letter was transcribed differently. */
function alike(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start++;
  const restA = a.slice(start);
  const restB = b.slice(start);
  return (
    restA.slice(1) === restB.slice(1) || restA.slice(1) === restB || restA === restB.slice(1)
  );
}

export type Match = {
  share: number;
  spans: Span[];
  /** How many words of the clip there are up to the last one found in the source. */
  until: number;
};

/** How much of the clip is said in the source, and where. */
export function matchWords(clip: Word[], source: Word[]): Match {
  const a = plain(clip);
  const b = plain(source);
  const rows = a.length;
  const width = b.length + 1;
  if (rows === 0 || b.length === 0) return { share: 0, spans: [], until: 0 };

  // Length of the run of equal words that ends at (i, j); 1-based.
  const runs = new Uint16Array((rows + 1) * width);
  for (let i = 1; i <= rows; i++) {
    for (let j = 1; j < width; j++) {
      if (alike(a[i - 1], b[j - 1])) runs[i * width + j] = runs[(i - 1) * width + j - 1] + 1;
    }
  }
  // Every word of a run gets the full length of that run.
  for (let i = rows - 1; i >= 1; i--) {
    for (let j = width - 2; j >= 1; j--) {
      if (runs[i * width + j]) {
        runs[i * width + j] = Math.max(runs[i * width + j], runs[(i + 1) * width + j + 1]);
      }
    }
  }

  // Longest common subsequence over the words that are in such a run.
  const best = new Uint16Array((rows + 1) * width);
  for (let i = 1; i <= rows; i++) {
    for (let j = 1; j < width; j++) {
      const at = i * width + j;
      best[at] = Math.max(best[at - width], best[at - 1]);
      if (runs[at] >= MIN_RUN) best[at] = Math.max(best[at], best[at - width - 1] + 1);
    }
  }

  const spans: Span[] = [];
  let until = 0;
  let i = rows;
  let j = width - 1;
  while (i > 0 && j > 0) {
    const at = i * width + j;
    if (best[at] === best[at - width]) i--;
    else if (best[at] === best[at - 1]) j--;
    else {
      // From the last word back to the first.
      until ||= i;
      const { start, end } = source[j - 1];
      const later = spans.at(-1);
      if (later && later[0] - end <= MAX_HOLE) later[0] = start;
      else spans.push([start, end]);
      i--;
      j--;
    }
  }
  return { share: best[rows * width + width - 1] / rows, spans: spans.reverse(), until };
}

const total = (spans: Span[]) => spans.reduce((sum, [start, end]) => sum + end - start, 0);

/** Shared seconds of two clips of the same source, as a share of the longer one. */
export function sameness(a: Span[], b: Span[]): number {
  let shared = 0;
  for (const [from, to] of a) {
    for (const [start, end] of b) shared += Math.max(0, Math.min(to, end) - Math.max(from, start));
  }
  return shared / Math.max(total(a), total(b), 0.001);
}

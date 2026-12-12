import type { CutWord } from "./segments";

const HOOK_SECONDS = 2;
const MAX_WORDS = 4;
const MAX_CHARS = 22;
/** A pause longer than this starts a new caption line. */
const PAUSE = 0.7;

// ASS colors are &HAABBGGRR.
const WHITE = "&H00FFFFFF";
const LIME = "&H003DFFC6";
const DARK = "&H000F0B0B";

/** H:MM:SS.cc */
function time(seconds: number): string {
  const cs = Math.max(0, Math.round(seconds * 100));
  const pad = (value: number) => String(value).padStart(2, "0");
  const minutes = Math.floor(cs / 6000);
  return `${Math.floor(minutes / 60)}:${pad(minutes % 60)}:${pad(Math.floor(cs / 100) % 60)}.${pad(cs % 100)}`;
}

/** Braces and backslashes are commands in ASS. Outfit has only the comma-below ș and ț. */
function plain(text: string): string {
  return text
    .replace(/\\/g, "/")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .replace(/ş/g, "ș")
    .replace(/ţ/g, "ț")
    .replace(/Ş/g, "Ș")
    .replace(/Ţ/g, "Ț")
    .trim();
}

const endsSentence = (word: string) => /[.!?…]["”»')]*$/.test(word);

/** Groups words into caption lines of 3 to 4 words. */
export function captionLines(words: CutWord[]): CutWord[][] {
  const lines: CutWord[][] = [];
  let line: CutWord[] = [];
  for (const word of words) {
    const last = line.at(-1);
    const chars = line.reduce((sum, item) => sum + item.word.length + 1, word.word.length);
    const full =
      last !== undefined &&
      (word.joint ||
        line.length >= MAX_WORDS ||
        chars > MAX_CHARS ||
        word.start - last.end > PAUSE ||
        endsSentence(last.word));
    if (full) {
      lines.push(line);
      line = [];
    }
    line.push(word);
  }
  if (line.length) lines.push(line);
  return lines;
}

/**
 * Burned captions for one clip: white with a black outline in the lower third, the
 * spoken word in lime, and the hook on a lime label for the first two seconds.
 * Word times are those of the clip, see `cutWords`.
 */
export function buildAss(words: CutWord[], length: number, hookText: string): string {
  const inside = words
    .map((word) => ({ ...word, word: plain(word.word) }))
    .filter((word) => word.word);

  const events: string[] = [];
  const lines = captionLines(inside);
  for (const [index, line] of lines.entries()) {
    // Full stops and commas break the lines but are not shown.
    const shown = line.map((item) => item.word.replace(/[.,;:]+(["”»')]*)$/, "$1"));
    const lineEnd = Math.min(lines[index + 1]?.[0].start ?? length, line.at(-1)!.end + 0.4);
    for (const [active, word] of line.entries()) {
      const until = line[active + 1]?.start ?? lineEnd;
      if (until - word.start < 0.01) continue;
      const text = shown
        .map((item, i) => (i === active ? `{\\c${LIME}&}${item}{\\c${WHITE}&}` : item))
        .join(" ");
      events.push(`Dialogue: 0,${time(word.start)},${time(until)},Caption,,0,0,0,,${text}`);
    }
  }

  const hook = plain(hookText);
  if (hook) {
    const until = time(Math.min(HOOK_SECONDS, length));
    events.push(`Dialogue: 1,${time(0)},${until},Hook,,0,0,0,,{\\fad(0,150)}${hook}`);
  }

  return `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,Outfit ExtraBold,96,${WHITE},${WHITE},&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,7,0,2,70,70,470,1
Style: Hook,Outfit ExtraBold,78,${DARK},${DARK},${LIME},${LIME},0,0,0,0,100,100,0,0,3,18,0,8,90,90,230,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${events.join("\n")}
`;
}

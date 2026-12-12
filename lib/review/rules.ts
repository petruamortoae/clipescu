// The seven rules of the AI review (shared PRD, section 16). Pure code without Node
// imports: the worker, the server and the browser all use it.
import { z } from "zod";
import type { Enums, Json } from "@/types/database";

/** In the order they are checked and shown. The codes are frozen. */
export const RULES = [
  "format", "credits", "ad_label", "from_material", "duplicate", "meaning", "banned",
] as const;
export type Rule = (typeof RULES)[number];

export const RULE_LABELS: Record<Rule, string> = {
  format: "Format",
  credits: "Artist și piesă",
  ad_label: "Marcaj publicitar",
  from_material: "Din materialul campaniei",
  duplicate: "Clip nou",
  meaning: "Sens păstrat",
  banned: "Conținut permis",
};

/** The name of the rule as people see it. */
export const ruleLabel = (row: { rule: Rule; label?: string }) => row.label ?? RULE_LABELS[row.rule];

/** from_material on an original clip (UGC): the track has to be heard instead. */
export const TRACK_LABEL = "Piesa campaniei";

/** Seconds of the source video, from-to. */
export type Span = [start: number, end: number];

const rowSchema = z.object({
  rule: z.enum(RULES),
  /** null: the AI could not decide, so a person has to. */
  pass: z.boolean().nullable(),
  detail: z.string(),
  /** Shown instead of the usual name of the rule, for example on an original clip. */
  label: z.string().optional(),
  /** Only on from_material: the part of the source this clip uses. */
  match: z
    .object({ source_video_id: z.string(), spans: z.array(z.tuple([z.number(), z.number()])) })
    .optional(),
});
export type VerdictRow = z.infer<typeof rowSchema>;

const NOT_CHECKED = "Nu am putut verifica automat.";

/** `submissions.verdict` as all seven rows, also when it is empty or incomplete. */
export function parseVerdict(verdict: Json | null): VerdictRow[] {
  const saved = (Array.isArray(verdict) ? verdict : []).flatMap((row) => {
    const parsed = rowSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
  return RULES.map(
    (rule) => saved.find((row) => row.rule === rule) ?? { rule, pass: null, detail: NOT_CHECKED },
  );
}

type Outcome = {
  status: Extract<Enums<"submission_status_t">, "approved" | "rejected" | "human_review">;
  verdict_reason: string;
};

/** Any failed rule rejects. Otherwise any undecided rule sends the clip to a person. */
export function decide(verdict: VerdictRow[]): Outcome {
  const failed = verdict.find((row) => row.pass === false);
  if (failed) return { status: "rejected", verdict_reason: failed.detail };
  const undecided = verdict.find((row) => row.pass === null);
  if (undecided) {
    return {
      status: "human_review",
      verdict_reason: `O persoană din echipă se uită pe clip. ${undecided.detail}`,
    };
  }
  return { status: "approved", verdict_reason: "Clipul respectă toate regulile. Îl poți posta." };
}

export const MIN_SECONDS = 15;
export const MAX_SECONDS = 60;
/** An export is often a few frames longer than the cut. */
const TOLERANCE = 0.5;

/** "72 de secunde", "8 secunde" */
export function inSeconds(value: number): string {
  const whole = Math.round(value);
  if (whole === 1) return "o secundă";
  const rest = whole % 100;
  return `${whole} ${whole === 0 || (rest > 0 && rest < 20) ? "secunde" : "de secunde"}`;
}

export function checkFormat(info: { duration: number; width: number; height: number }): VerdictRow {
  const { duration, width, height } = info;
  const fail = (detail: string): VerdictRow => ({ rule: "format", pass: false, detail });
  if (duration > MAX_SECONDS + TOLERANCE) {
    return fail(`Clipul are ${inSeconds(duration)}. Limita este ${MAX_SECONDS}.`);
  }
  if (duration < MIN_SECONDS - TOLERANCE) {
    return fail(`Clipul are ${inSeconds(duration)}. Minimul este ${MIN_SECONDS}.`);
  }
  if (width >= height) {
    return fail(`Clipul nu e vertical (${width}×${height}). Exportă-l la 1080×1920.`);
  }
  return { rule: "format", pass: true, detail: `Vertical, ${inSeconds(duration)}.` };
}

/** Lower case without diacritics: "Ștefan" and "stefan" are the same name. */
export const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The name as separate words, or inside a hashtag or mention: #MiezDeNoapte, @nova.oficial */
function names(caption: string, name: string): boolean {
  const words = fold(name).match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.length === 0) return true;
  const text = fold(caption);
  // Whole words only: "inovator" does not name NOVA.
  const spaced = words.join("[^\\p{L}\\p{N}]+");
  if (new RegExp(`(?<![\\p{L}\\p{N}])${spaced}(?![\\p{L}\\p{N}])`, "u").test(text)) return true;
  const joined = words.join("");
  return (text.match(/[#@][\p{L}\p{N}_.]+/gu) ?? [])
    .map((tag) => tag.replace(/[^\p{L}\p{N}]/gu, ""))
    .some((tag) => tag.startsWith(joined) || tag.endsWith(joined));
}

export function checkCredits(
  caption: string | null,
  artist: string,
  track: string | null,
): VerdictRow {
  const missing = [artist, track].filter(
    (name): name is string => Boolean(name) && !names(caption ?? "", name!),
  );
  if (missing.length === 0) {
    return { rule: "credits", pass: true, detail: "Descrierea îi numește corect." };
  }
  const list = missing.map((name) => `„${name}”`).join(" și ");
  return {
    rule: "credits",
    pass: false,
    detail:
      missing.length === 1
        ? `Din descriere lipsește ${list}. Adaugă numele și trimite din nou.`
        : `Din descriere lipsesc ${list}. Adaugă-le și trimite din nou.`,
  };
}

export function checkAdLabel(caption: string | null): VerdictRow {
  // Whole hashtag: #adevăr is not a label.
  const pass = /#(ad|publicitate)(?![\p{L}\p{N}_])/u.test(fold(caption ?? ""));
  return {
    rule: "ad_label",
    pass,
    detail: pass
      ? "Descrierea are marcajul de publicitate."
      : "Din descriere lipsește marcajul de publicitate. Adaugă #ad și trimite din nou.",
  };
}

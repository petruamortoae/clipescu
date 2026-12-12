import { dayString } from "@/lib/points/rules";

// The page checks the limits first; the worker checks again, because a clipper can
// write a request and its job straight into the database, and here is where the
// model is paid.
export { PROMPT_ATTEMPT_LIMIT, PROMPT_LIMIT } from "@/lib/limits";

const hour = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Bucharest",
  hour: "2-digit",
  hourCycle: "h23",
});

/** 00:00 of the Bucharest day of `now`, as campaignDay in workflow-server.ts. */
export function dayStart(now: Date): string {
  // At 00:00 UTC Bucharest is still on the same offset as at its own midnight.
  const utc = Date.parse(`${dayString(now)}T00:00:00Z`);
  return new Date(utc - Number(hour.format(utc)) * 3_600_000).toISOString();
}

const TLDS = "ro|com|net|org|io|md|eu|ly|me|gg|tv|co|app|link|info|xyz|shop|store|online|site";
// A domain needs 3 characters before the dot and a lower-case ending: "pot.Eu plec"
// is a missing space and "nota 9.5" a number. "#1" and "@ 8" are not tags either.
const DOMAIN = String.raw`(?<![\p{L}\p{N}.@-])(?:[\p{L}\p{N}-]+\.)*[\p{L}\p{N}-]{3,}\.(?:${TLDS})(?![\p{L}\p{N}-])(?:\/\S*)?`;
const PROMO = new RegExp(
  [
    String.raw`https?:\/\/\S*`,
    String.raw`(?<![\p{L}\p{N}])www\.\S*`,
    DOMAIN,
    String.raw`(?<![\p{L}\p{N}])@\p{L}[\p{L}\p{N}_.]*`,
    String.raw`#\p{L}[\p{L}\p{N}_]*`,
  ].join("|"),
  "gu",
);
/** What is left of a title or hook must still say something. */
const MIN_WORDS = 3;

/** A URL, an @handle or a hashtag: a clip of the library is not a place for ads. */
export function promotes(text: string | null | undefined): boolean {
  return !!text && text.search(PROMO) >= 0;
}

/**
 * The text without its links, @handles and hashtags. Null when fewer than 3 words
 * are left. The model was already paid, so one stray tag should not cost the clip.
 */
export function withoutPromo(text: string): string | null {
  if (!promotes(text)) return text;
  const rest = text
    .replace(PROMO, " ")
    .replace(/\s+/g, " ")
    .replace(/ (?=[.,;:!?…])/g, "")
    .trim();
  const words = rest.split(" ").filter((word) => /[\p{L}\p{N}]/u.test(word));
  return words.length >= MIN_WORDS ? rest : null;
}

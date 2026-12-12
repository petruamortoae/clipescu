import { z } from "zod";

// The database refuses [[:cntrl:]], which is \p{Cc} in Postgres. The two separators are refused
// here as well, so no reading of that class can be wider than this one.
const CONTROL = /[\p{Cc}\u2028\u2029]/u;

/** Characters, not UTF-16 units: the database counts an emoji as one (char_length). */
export function nameLength(value: string) {
  return [...value].length;
}

/**
 * The rule of profiles.display_name: 2 to `max` characters after trim, no control characters.
 * A name that passes here must pass in the database, or the account is left without a profile.
 */
export function displayName(max: number, text: { short?: string; long?: string; invalid?: string } = {}) {
  return z.string().trim()
    .refine((value) => nameLength(value) >= 2, text.short)
    .refine((value) => nameLength(value) <= max, text.long)
    .refine((value) => !CONTROL.test(value), text.invalid);
}

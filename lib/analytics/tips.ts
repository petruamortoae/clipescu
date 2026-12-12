// What a clipper may see of the company's brief (artist_insights.summary.bullets).
// Pure, so it runs in tests: the database function campaign_tips gives the rows, already
// cut to the first 4 points of the brief for an accepted member of a live campaign.
// The filter below stays as the second guard on the text.

export type Tip = { title: string; text: string | null };

/** Same number as the cut in campaign_tips (migration 20261213090500). */
export const MAX_TIPS = 4;
const MAX_TITLE = 90;
const MAX_TEXT = 220;

/** The brief says this when a topic has too few clips: nothing to advise. */
const NO_DATA = /^date insuficiente/i;
/** Money, in any way the brief could write it. "platformă" must pass. */
const MONEY = /\b(lei|leu|ron|eur|euro|usd|dolari?|buget\w*|tarif\w*|bani\w*|plat[aă]|pl[aă][tț]i\w*|pl[aă]te[sș]\w*)|[€$]/i;
/** A handle or a link would point at a person or an account. */
const PERSON = /@\w|https?:\/\/|www\./i;

const clean = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");
const safe = (value: string) => !MONEY.test(value) && !PERSON.test(value);

/**
 * The first points of the brief (moments, opening, length, where and when), without
 * the ones that have no data. A point whose title is not safe is dropped; a text that
 * is not safe or too long is left out and the title stays.
 */
export function clipperTips(rows: readonly { title?: unknown; body?: unknown }[] | null | undefined): Tip[] {
  const tips: Tip[] = [];
  for (const row of rows ?? []) {
    const title = clean(row?.title);
    if (!title || title.length > MAX_TITLE || NO_DATA.test(title) || !safe(title)) continue;
    const text = clean(row?.body);
    tips.push({ title, text: text && text.length <= MAX_TEXT && safe(text) ? text : null });
    if (tips.length === MAX_TIPS) break;
  }
  return tips;
}

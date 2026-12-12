// The campaign budget is the ceiling of what a campaign pays (finding 20). This file is the rule.
// `save_clipper_stats` (supabase/migrations/20261213080150_budget_cap_atomic.sql) repeats
// `shareBudget` step by step under a lock per campaign; change the two together. Pure.
//
// `clipper_stats.earnings_ron` is the ledger: the sum over a campaign never passes `budget_ron`.
// 1. New earnings are first come, first served: they come only from what the others left. When
//    the budget is spent, more views bring points and no more lei.
// 2. What a clipper holds is not taken back because others earn more, and not while a clip is
//    only flagged: the lei of a flagged clip stay with its clipper until the flag is cleared or
//    the clip is rejected. Only then are they free for the others.
// 3. A ledger found above the budget (saved before the cap, or the budget was lowered) is scaled:
//    every clipper keeps the same part of it, rounded down to cents. Nobody loses by order.

const cents = (value: number) => Math.round(value * 100);

/** One clipper counted again: the earnings by the pay rules, and those of clips that are flagged and not rejected. */
export type Counted = readonly [id: string, raw: number, disputed?: number];

/** What one clipper may hold, when the other clippers of the campaign hold `others`. */
export function capEarnings(raw: number, others: number, budget: number): number {
  return Math.max(0, Math.min(cents(raw), cents(budget) - cents(others))) / 100;
}

/** What a clipper is due before the budget: the raw earnings, or what is held while `disputed` covers the drop. */
export function dueEarnings(raw: number, held: number, disputed = 0): number {
  return Math.max(cents(raw), Math.min(cents(held), cents(raw) + cents(disputed))) / 100;
}

/** Rule 3. A ledger at or under the budget comes back as it is. */
export function scaleToBudget(budget: number, saved: ReadonlyMap<string, number>): Map<string, number> {
  const limit = BigInt(Math.max(0, cents(budget)));
  const total = [...saved.values()].reduce((sum, value) => sum + BigInt(cents(value)), BigInt(0));
  if (total <= limit) return new Map(saved);
  // Whole cents, so the division rounds down exactly.
  return new Map(Array.from(saved, ([id, value]) => [id, Number(BigInt(cents(value)) * limit / total) / 100]));
}

/**
 * The ledger of one campaign after some clippers were counted again, in the order given.
 * `saved` is what every clipper of the campaign holds now.
 */
export function shareBudget(budget: number, saved: ReadonlyMap<string, number>, counted: Iterable<Counted>) {
  const ledger = scaleToBudget(budget, saved);
  let total = [...ledger.values()].reduce((sum, value) => sum + cents(value), 0);
  for (const [id, raw, disputed] of counted) {
    const held = ledger.get(id) ?? 0;
    const next = capEarnings(dueEarnings(raw, held, disputed), (total - cents(held)) / 100, budget);
    ledger.set(id, next);
    total += cents(next) - cents(held);
  }
  return ledger;
}

/** What the company has spent: the ledger, never above the budget. */
export function campaignSpend(budget: number, ledger: Iterable<number>): number {
  let total = 0;
  for (const value of ledger) total += cents(value);
  return Math.max(0, Math.min(total, cents(budget))) / 100;
}

/**
 * The part of a clipper's raw earnings that the ledger pays, never above 1. Each clip is shown
 * times this. A ledger that holds more than the raw earnings (a flagged clip, or metrics newer
 * than the last count) does not raise the other clips.
 */
export function paidShare(held: number, raw: number): number {
  return raw > 0 ? Math.max(0, Math.min(1, held / raw)) : 0;
}

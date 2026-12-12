import assert from "node:assert/strict";
import test from "node:test";
import { campaignSpend, capEarnings, dueEarnings, paidShare, scaleToBudget, shareBudget } from "./budget";

const sum = (ledger: Map<string, number>) => [...ledger.values()].reduce((a, b) => a + Math.round(b * 100), 0) / 100;

test("below the budget every clipper keeps the raw earnings", () => {
  assert.equal(capEarnings(120.5, 300, 5000), 120.5);
  const ledger = shareBudget(5000, new Map([["a", 100]]), [["a", 150], ["b", 40.25]]);
  assert.deepEqual([...ledger], [["a", 150], ["b", 40.25]]);
});

test("new earnings are first come, first served and never pass the budget", () => {
  assert.equal(capEarnings(2000, 4500, 5000), 500);
  assert.equal(capEarnings(2000, 5000, 5000), 0);
  const ledger = shareBudget(5000, new Map(), [["a", 3000], ["b", 3000], ["c", 3000]]);
  assert.deepEqual([...ledger], [["a", 3000], ["b", 2000], ["c", 0]]);
  assert.equal(sum(ledger), 5000);
});

test("what a clipper holds is not taken back when others earn more", () => {
  const saved = new Map([["a", 3000], ["b", 1500]]);
  const ledger = shareBudget(5000, saved, [["b", 4000], ["a", 3200]]);
  assert.equal(ledger.get("b"), 2000);
  assert.equal(ledger.get("a"), 3000);
  assert.equal(sum(ledger), 5000);
});

test("clippers that were not counted again keep their place in the budget", () => {
  const ledger = shareBudget(5000, new Map([["a", 4900], ["b", 0]]), [["b", 800]]);
  assert.equal(ledger.get("a"), 4900);
  assert.equal(ledger.get("b"), 100);
});

test("raw earnings that drop with nothing disputed, as for a rejected clip, free the budget", () => {
  assert.equal(dueEarnings(0, 3000), 0);
  const ledger = shareBudget(5000, new Map([["a", 3000], ["b", 2000]]), [["a", 0], ["b", 4500]]);
  assert.deepEqual([...ledger], [["a", 0], ["b", 4500]]);
});

test("the lei of a clip that is only flagged stay with its clipper", () => {
  // A campaign at its budget. A's best clip (2,000 lei) is flagged; B and C earn more in the same count.
  const saved = new Map([["a", 3000], ["b", 1500], ["c", 500]]);
  const flagged = shareBudget(5000, saved, [["a", 1000, 2000], ["b", 4000], ["c", 4000]]);
  assert.deepEqual([...flagged], [["a", 3000], ["b", 1500], ["c", 500]]);
  // The other order gives the same: nothing of A's is free to hand out.
  assert.deepEqual([...shareBudget(5000, saved, [["b", 4000], ["c", 4000], ["a", 1000, 2000]])],
    [["a", 3000], ["b", 1500], ["c", 500]]);
  // The company clears the flag and only A is counted again: A has lost nothing.
  assert.equal(shareBudget(5000, flagged, [["a", 3000]]).get("a"), 3000);
});

test("a flagged clip holds back no more than it could earn, and nothing new", () => {
  // The disputed clip covers 500 of the 2,000 drop.
  assert.equal(dueEarnings(1000, 3000, 500), 1500);
  // Held lei never grow from a disputed clip: its jump in views is not paid.
  assert.equal(dueEarnings(1000, 1200, 9000), 1200);
  assert.equal(dueEarnings(1300, 1200, 9000), 1300);
  const ledger = shareBudget(5000, new Map([["a", 3000], ["b", 2000]]), [["a", 1000, 500], ["b", 9000]]);
  assert.deepEqual([...ledger], [["a", 1500], ["b", 3500]]);
});

test("once the flagged clip is rejected its lei are free for the others", () => {
  const held = shareBudget(5000, new Map([["a", 3000], ["b", 2000]]), [["a", 1000, 2000], ["b", 4000]]);
  assert.deepEqual([...held], [["a", 3000], ["b", 2000]]);
  const decided = shareBudget(5000, held, [["a", 1000, 0], ["b", 4000]]);
  assert.deepEqual([...decided], [["a", 1000], ["b", 4000]]);
});

test("a ledger saved above the budget is scaled, not cut by order", () => {
  // Three clippers saved at 3,000 lei each, budget 5,000: nobody ends at 0.
  const even = scaleToBudget(5000, new Map([["a", 3000], ["b", 3000], ["c", 3000]]));
  assert.deepEqual([...even], [["a", 1666.66], ["b", 1666.66], ["c", 1666.66]]);
  const uneven = scaleToBudget(5000, new Map([["a", 6000], ["b", 3000], ["c", 1000]]));
  assert.deepEqual([...uneven], [["a", 3000], ["b", 1500], ["c", 500]]);
  // The order of the rows and of the count does not matter.
  const saved = new Map([["a", 4000], ["b", 4000]]);
  assert.deepEqual([...shareBudget(5000, saved, [["a", 4000], ["b", 4000]])], [["a", 2500], ["b", 2500]]);
  assert.deepEqual([...shareBudget(5000, saved, [["b", 4000], ["a", 4000]])], [["a", 2500], ["b", 2500]]);
  // Also for the clippers that were not counted again.
  assert.deepEqual([...shareBudget(5000, new Map([["a", 6000], ["b", 3000], ["c", 1000]]), [["c", 1000]])],
    [["a", 3000], ["b", 1500], ["c", 500]]);
});

test("scaling rounds down to cents and never passes the budget", () => {
  const saved = new Map(Array.from({ length: 7 }, (_, i) => ["c" + i, 33.33 * (i + 1)] as const));
  const scaled = scaleToBudget(100, saved);
  assert.ok(sum(scaled) <= 100);
  assert.ok(sum(scaled) > 100 - 7 * .01);
  for (const [id, value] of scaled) {
    assert.equal(Math.round(value * 100) / 100, value);
    assert.ok(value <= saved.get(id)! * 100 / sum(saved) + 1e-9);
  }
  assert.deepEqual([...scaleToBudget(0, new Map([["a", 10]]))], [["a", 0]]);
  assert.deepEqual([...scaleToBudget(-5, new Map([["a", 10]]))], [["a", 0]]);
  // Large sums stay exact.
  assert.deepEqual([...scaleToBudget(9_000_000, new Map([["a", 9_000_000.01], ["b", 9_000_000.01]]))],
    [["a", 4_500_000], ["b", 4_500_000]]);
});

test("a ledger at or under the budget is not scaled", () => {
  const saved = new Map([["a", 3000], ["b", 2000]]);
  assert.deepEqual([...scaleToBudget(5000, saved)], [...saved]);
  assert.deepEqual([...scaleToBudget(6000, saved)], [...saved]);
});

test("two counts from the same old reading cannot both hand out the same lei", () => {
  // Both read a ledger with 1,000 lei left. Each alone would take all of it.
  const read = new Map([["a", 4000]]);
  assert.equal(shareBudget(5000, read, [["b", 1000]]).get("b"), 1000);
  assert.equal(shareBudget(5000, read, [["c", 1000]]).get("c"), 1000);
  // save_clipper_stats applies the rule again, one count at a time, on what is saved by then.
  const first = shareBudget(5000, read, [["b", 1000]]);
  const second = shareBudget(5000, first, [["c", 1000]]);
  assert.deepEqual([...second], [["a", 4000], ["b", 1000], ["c", 0]]);
  assert.equal(sum(second), 5000);
});

test("cents do not drift", () => {
  const raw = Array.from({ length: 30 }, (_, i) => ["c" + i, 33.33] as const);
  const ledger = shareBudget(500, new Map(), raw);
  assert.equal(campaignSpend(500, ledger.values()), 500);
  assert.equal(ledger.get("c14"), 33.33);
  assert.equal(ledger.get("c15"), .05);
  assert.equal(ledger.get("c16"), 0);
});

test("the company sees the sum of the ledger, never above the budget", () => {
  assert.equal(campaignSpend(5000, [1200.1, 300.2]), 1500.3);
  assert.equal(campaignSpend(5000, [4000, 4000]), 5000);
  assert.equal(campaignSpend(5000, []), 0);
});

test("clips are shown with the paid part of their earnings, never more than they earned", () => {
  assert.equal(paidShare(500, 2000), .25);
  assert.equal(paidShare(300, 300), 1);
  assert.equal(paidShare(0, 0), 0);
  assert.equal(paidShare(100, 0), 0);
  // The ledger holds 100 lei from two clips of 50; one became suspicious, so the raw sum is 50.
  assert.equal(paidShare(100, 50), 1);
  assert.equal(50 * paidShare(100, 50), 50);
  assert.equal(paidShare(-10, 50), 0);
});

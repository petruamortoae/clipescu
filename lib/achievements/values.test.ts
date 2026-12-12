import assert from "node:assert/strict";
import { test } from "node:test";
import { CATALOGUE, tierFor, TROPHY_CODES } from "./catalogue";
import { trophyValues, type TrophyClip, type TrophyInput } from "./values";

const clip = (n: number, more: Partial<TrophyClip> = {}): TrophyClip => ({
  id: "clip-" + String(n).padStart(3, "0"), artist: "nova", firstPass: true, at: "2026-12-01T10:00:00Z",
  verifiedViews: 0, shares: 0, ...more,
});
const input = (more: Partial<TrophyInput> = {}): TrophyInput => ({
  clips: [], ranks: [], firstCampaign: null, jackpots: new Set(),
  launch: { start: "2026-12-12", end: "2026-12-13" }, ...more,
});

test("the catalogue has 14 trophies with six rising thresholds", () => {
  assert.equal(TROPHY_CODES.length, 14);
  for (const { thresholds } of Object.values(CATALOGUE)) {
    assert.equal(thresholds.length, 6);
    assert.deepEqual(thresholds, [...new Set(thresholds)].sort((a, b) => a - b));
  }
});

test("a tier starts exactly at its threshold", () => {
  const { thresholds } = CATALOGUE["primul-cut"];
  assert.deepEqual([0, 1, 2, 3, 9, 10, 50, 999].map((value) => tierFor(value, thresholds)), [-1, 0, 0, 1, 2, 3, 5, 5]);
});

test("clips, first tries, artists and shares", () => {
  const values = trophyValues(input({ clips: [
    clip(1, { shares: 90 }), clip(2, { firstPass: false, shares: 260 }), clip(3, { artist: "radu-k" }),
  ] }));
  assert.equal(values["primul-cut"].value, 3);
  assert.equal(values["din-prima"].value, 2);
  assert.equal(values["multi-artist"].value, 2);
  assert.equal(values["fan-adevarat"].value, 2);
  assert.equal(values["da-mai-departe"].value, 260);
});

test("Midas needs five clips of 100,000 views for one set", () => {
  const big = (n: number) => Array.from({ length: n }, (_, i) => clip(i, { verifiedViews: 100_000 }));
  assert.equal(trophyValues(input({ clips: [...big(4), clip(9, { verifiedViews: 99_999 })] }))["mana-lui-midas"].value, 0);
  assert.equal(trophyValues(input({ clips: big(11) }))["mana-lui-midas"].value, 2);
});

test("a win counts for all three rank trophies, fourth place only for the top 10", () => {
  const values = trophyValues(input({ ranks: [
    { campaignId: "a", rank: 1 }, { campaignId: "b", rank: 3 }, { campaignId: "c", rank: 10 }, { campaignId: "d", rank: 11 },
  ] }));
  assert.deepEqual([values["top-10"].value, values.podium.value, values.campion.value], [3, 2, 1]);
});

test("Dark Horse asks for a win in the first campaign joined", () => {
  const ranks = [{ campaignId: "a", rank: 2 }, { campaignId: "b", rank: 1 }];
  assert.deepEqual(trophyValues(input({ ranks, firstCampaign: "a" }))["dark-horse"], { eligible: false, value: 1 });
  assert.deepEqual(trophyValues(input({ ranks, firstCampaign: "b" }))["dark-horse"], { eligible: true, value: 1 });
});

test("months and the launch follow the Bucharest calendar", () => {
  // 22:30 UTC on the last of November is already December in Bucharest.
  const early = trophyValues(input({ clips: [clip(1, { at: "2026-11-30T22:30:00Z" }), clip(2, { at: "2026-11-30T20:00:00Z" })] }));
  assert.equal(early.veteran.value, 2);
  assert.equal(early["founding-member"].eligible, false);
  const launch = trophyValues(input({ clips: [
    clip(1, { at: "2026-10-05T10:00:00Z" }), clip(2, { at: "2026-12-11T22:30:00Z" }), clip(3, { at: "2027-02-01T10:00:00Z" }),
  ] }));
  assert.deepEqual(launch["founding-member"], { eligible: true, value: 2 });
  assert.equal(launch.veteran.value, 3);
});

test("Jackpot counts from the clip that hit the number", () => {
  const clips = [1, 2, 3, 4].map((n) => clip(n, { at: `2026-12-0${n}T10:00:00Z` }));
  assert.deepEqual(trophyValues(input({ clips, jackpots: new Set(["clip-003"]) })).jackpot, { eligible: true, value: 2 });
  assert.deepEqual(trophyValues(input({ clips })).jackpot, { eligible: false, value: 0 });
});

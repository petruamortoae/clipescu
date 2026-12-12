import assert from "node:assert/strict";
import { test } from "node:test";
import { compareClips, type Observation } from "./insights";

function clip(id: string, completion = .5, skips = .3, shares = 10, campaign = "nova"): Observation {
  return {
    id, campaign_id: campaign,
    submission_metrics: [{ completion_rate: completion, skip_rate: skips, shares, views: 1000 }],
  };
}

const own = new Set(["mine"]);
const four = [clip("b"), clip("c"), clip("d"), clip("e")];

test("a comparison needs five distinct measured clips in the same campaign", () => {
  const unknown = clip("unknown");
  unknown.submission_metrics[0].skip_rate = null;
  const empty = clip("empty");
  empty.submission_metrics[0].views = 0;
  const group = [clip("mine"), ...four.slice(0, 3), clip("b"), clip("a", .3, .2, 1, "other"), unknown, empty];
  assert.equal(compareClips(own, group).size, 0);
  assert.equal(compareClips(own, [...group, clip("f")]).get("mine")?.count, 5);
});

test("use the latest sample, treat fewer skips as better and only return the owner's results", () => {
  const mine = clip("mine", .6, .2, 4);
  mine.submission_metrics.push(...clip("older", .1, .9, 0).submission_metrics);
  const results = compareClips(own, [mine, ...four]);
  assert.equal(results.size, 1);
  assert.equal(results.get("mine")?.title, "De ce a mers");
  assert.deepEqual(results.get("mine")?.own, { completion: .6, skips: .2, shares: .004 });
  assert.deepEqual(results.get("mine")?.benchmark, { completion: .5, skips: .3, shares: .01 });
});

test("advice targets the weakest metric and a tie is neutral", () => {
  const weak = compareClips(own, [clip("mine", .4, .8, 10), ...four]).get("mine");
  assert.equal(weak?.title, "De ce nu a mers");
  assert.ok(weak?.advice.includes("primele trei secunde"));
  assert.equal(compareClips(own, [clip("mine"), ...four]).get("mine")?.title, "Cum se compară clipul tău");
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { isSuspicious } from "../score/results";
import { personas, type ClipAttributes } from "./personas";
import { nextMetric } from "./tick";

const clip: ClipAttributes = {
  moment_type: "funny", hook_type: "reaction", platform: "tiktok", length_s: 20, posted_hour: 19,
};

test("a tick adds 300 to 2500 views and engagement only on the new views", () => {
  const first = nextMetric(personas.nova, clip, undefined, () => 0);
  assert.equal(first.views, 300);
  const previous = { ...first, id: "one", captured_at: null };
  const last = nextMetric(personas.nova, clip, previous, () => .999999);
  assert.equal(last.views - first.views, 2500);
  const next = nextMetric(personas.nova, clip, previous, () => .5);
  assert.equal(next.views, 1700);
  assert.deepEqual([next.likes - first.likes, next.comments - first.comments,
    next.shares - first.shares, next.saves - first.saves], [84, 8, 11, 14]);
  assert.equal(isSuspicious([next, first]), false);
  assert.equal(next.is_simulated, true);
});

test("watch rates are weighted by view count and cumulative actions never decrease", () => {
  for (const persona of Object.values(personas)) {
    const first = nextMetric(persona, clip, undefined, () => .1);
    const delta = nextMetric(persona, clip, undefined, () => .9);
    const next = nextMetric(persona, clip, { ...first, id: "one", captured_at: null }, () => .9);
    for (const field of ["sends", "profile_visits", "follows", "sound_clicks"] as const) {
      assert.equal(next[field], first[field] + delta[field]);
    }
    const average = (first.avg_watch_s * first.views + delta.avg_watch_s * delta.views) / next.views;
    assert.equal(next.avg_watch_s, Number(average.toFixed(2)));
    assert.ok(Math.abs(next.completion_rate - next.avg_watch_s / 20) < .00001);
    assert.ok(next.skip_rate >= first.skip_rate && next.skip_rate <= delta.skip_rate);
  }
});

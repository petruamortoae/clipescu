import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareMissions } from "../missions/update";
import { rankIn, type Activity } from "./activity";
import { clipEventPlan, eventId } from "./events";
import { computePoints, dayNumber, levelProgress, median, rewardEligible, streaks } from "./rules";
import { isSuspicious } from "../score/results";

const clip = { views: 3000, status: "approved", threshold: 3000, cap: 500000, rate: 10, campaignPoints: 500 };

test("payable threshold, campaign bonus, view rounding and independent caps", () => {
  const below = computePoints({ ...clip, views: 2999 });
  assert.equal(below.earnings, 0);
  assert.equal(below.total, 29);
  assert.equal(computePoints(clip).earnings, 30);
  assert.equal(computePoints(clip).total, 530);
  const high = computePoints({ ...clip, cap: 200000, views: 1000000, campaignPoints: 275, status: "posted" });
  assert.equal(high.earnings, 2000);
  assert.equal(high.total, 5275);
});

test("approval, own prompt, strict median and exclusive streak multipliers", () => {
  const input = { ...clip, firstPass: true, ownAngle: true, score: 50, median: 50 };
  assert.equal(computePoints(input).total, 680);
  assert.equal(computePoints({ ...input, score: 51 }).total, 850);
  assert.equal(computePoints({ ...input, score: 51, streak: 3 }).total, 1020);
  assert.equal(computePoints({ ...input, score: 51, streak: 7 }).total, 1275);
  assert.equal(median([100, 4, 8, 2]), 6);
  assert.equal(median([8, 100, 2]), 8);
  assert.equal(median([]), null);
});

test("only rejected meaning or banned violations cost points", () => {
  const bad = { ...clip, status: "rejected", firstPass: true, ownAngle: true, streak: 7 };
  assert.equal(computePoints(bad).total, 0);
  assert.equal(computePoints({ ...bad, violation: true }).total, -100);
  assert.equal(computePoints({ ...bad, status: "human_review", violation: true }).total, 0);
});

test("flag thresholds and payment hold", () => {
  const metric = { views: 100000, likes: 480, shares: 12, comments: 8 };
  assert.equal(isSuspicious([metric]), false);
  assert.equal(isSuspicious([{ ...metric, likes: 479 }]), true);
  assert.equal(isSuspicious([metric, { ...metric, views: 80000 }]), false);
  assert.equal(isSuspicious([metric, { ...metric, views: 79999 }]), true);
  assert.equal(isSuspicious([{ views: 999, likes: 0, shares: 0, comments: 0 }]), false);
  assert.equal(computePoints({ ...clip, flagged: true }).earnings, 0);
  assert.equal(computePoints({ ...clip, flagged: true }).kinds.campaign_clip, 0);
});

test("levels and reward eligibility across a threshold", () => {
  assert.deepEqual([-100, 1999, 2000, 10000, 50000].map((n) => levelProgress(n).level),
    ["Bronz", "Bronz", "Argint", "Aur", "Platina"]);
  assert.equal(rewardEligible(1900, "Argint", 1500), false);
  assert.equal(rewardEligible(2000, "Argint", 1500), true);
  assert.equal(rewardEligible(10000, "Aur", 11000), false);
});

test("calendar streaks deduplicate days, use local midnight and reset after an idle day", () => {
  const first = dayNumber("2026-03-28T22:00:00Z");
  assert.equal(dayNumber("2026-03-29T21:00:00Z"), first + 1);
  const days = [11, 9, 10, 10, 8, 7, 6, 5, 1];
  assert.equal(streaks(days, 12).current, 7);
  assert.equal(streaks(days, 13).current, 0);
  assert.equal(streaks(days, 13).longest, 7);
});

test("approval on appeal cancels the existing violation once, even with the original verdict", () => {
  const change = (status: string) => ({
    id: "submission", ...computePoints({ ...clip, status, views: 0, violation: true, firstPass: false }),
  });
  const denied = clipEventPlan("user", "campaign", [change("rejected")], []);
  assert.equal(denied.total, -100);
  const penalty = denied.changes[0];
  const saved = { id: penalty.id!, submission_id: "submission", kind: "violation",
    points: penalty.points, created_at: penalty.created_at ?? null };
  const accepted = clipEventPlan("user", "campaign", [change("approved")], [saved]);
  assert.equal(accepted.total, 0);
  assert.equal(accepted.changes.length, 1);
  assert.equal(accepted.changes[0].id, penalty.id);
  assert.equal(accepted.changes[0].points, 0);
  const retried = clipEventPlan("user", "campaign", [change("approved")], [{ ...saved, points: 0 }]);
  assert.equal(retried.total, 0);
  assert.equal(retried.changes.length, 0);
});

test("a new ten-thousand reward can qualify a clipper for top ten in the same update", () => {
  const clips: Activity["records"] = [{
    id: "clip", campaignId: "campaign", status: "posted", approved: true, firstPass: true,
    day: null, artist: "nova", ownAngle: false, violation: false, score: null, verified: 10001, flagged: false,
  }];
  const missions = [
    { id: "views", code: "ten_k", target: 10000, reward_points: 300 },
    { id: "rank", code: "top_ten", target: 1, reward_points: 250 },
  ];
  const others = Array.from({ length: 10 }, (_, i) =>
    ({ clipper_id: String(i), points: i === 9 ? 2250 : 3000, verified_views: 0 }));
  const plan = prepareMissions("me", "campaign", clips, missions, [], new Set());
  const rank = rankIn(others, "me", { points: 2000 + plan.bonus, verified_views: 10001 });
  assert.equal(plan.bonus, 300);
  assert.equal(rank, 10);
  assert.deepEqual(plan.finish(rank).awards.map((event) => event.points), [300, 250]);
  const replay = prepareMissions("me", "campaign", clips, missions, [], new Set([eventId("me:mission:views")]));
  assert.equal(replay.bonus, 0);
  assert.equal(replay.finish(11).awards.some((event) => event.kind === "mission:top_ten"), false);
});

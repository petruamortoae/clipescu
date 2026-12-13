import assert from "node:assert/strict";
import { test } from "node:test";
import { missionProgress } from "../missions/update";
import type { Activity } from "./activity";
import { clipEventPlan } from "./events";
import { computePoints, dayNumber, dayString, impactBonus, levelProgress, median, rewardEligible,
  streakMultiplier, streaks, viewPointsDue } from "./rules";
import { isSuspicious } from "../score/results";

const clip = { views: 3000, status: "posted", threshold: 3000, cap: 500000, rate: 10, campaignPoints: 500 };

test("payable threshold, campaign bonus and a paid cap that does not limit points", () => {
  const below = computePoints({ ...clip, views: 2999 });
  assert.equal(below.earnings, 0);
  assert.equal(below.total, 29);
  assert.equal(computePoints(clip).earnings, 30);
  assert.equal(computePoints(clip).total, 530);
  const high = computePoints({ ...clip, cap: 200000, views: 1000000, campaignPoints: 275 });
  assert.equal(high.earnings, 2000);
  assert.equal(high.viewPoints, 10000);
  assert.equal(high.total, 10275);
});

test("only a posted clip earns view points, the first try brings 50", () => {
  assert.equal(computePoints({ ...clip, status: "approved" }).viewPoints, 0);
  assert.equal(computePoints({ ...clip, firstPass: true }).total, 580);
  assert.equal("own_angle" in computePoints(clip).kinds, false);
});

test("a reading adds only the views that were not awarded yet", () => {
  assert.equal(viewPointsDue(99, 0), 0);
  assert.equal(viewPointsDue(1250, 0), 12);
  assert.equal(viewPointsDue(3999, 12), 27);
  assert.equal(viewPointsDue(3999, 39), 0);
  assert.equal(viewPointsDue(1_000_000, 5000), 5000);
  assert.equal(viewPointsDue(100, 39), 0);
});

test("streak multiplier starts on day 3 and grows on day 7", () => {
  assert.deepEqual([0, 1, 2, 3, 6, 7, 30].map(streakMultiplier), [1, 1, 1, 1.2, 1.2, 1.5, 1.5]);
});

test("impact bonus only above the median", () => {
  assert.equal(impactBonus(1000, 51, 50), 250);
  assert.equal(impactBonus(1002, 51, 50), 251);
  assert.equal(impactBonus(1000, 50, 50), 0);
  assert.equal(impactBonus(1000, 50, null), 0);
  assert.equal(median([100, 4, 8, 2]), 6);
  assert.equal(median([8, 100, 2]), 8);
  assert.equal(median([]), null);
});

test("only rejected meaning or banned violations cost points", () => {
  const bad = { ...clip, status: "rejected", firstPass: true };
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
  assert.equal(isSuspicious([{ ...metric, likes: 479 }], "2026-12-13T09:00:00Z"), false);
  assert.equal(isSuspicious([{ views: 999, likes: 0, shares: 0, comments: 0 }]), false);
  assert.equal(computePoints({ ...clip, flagged: true }).earnings, 0);
  assert.equal(computePoints({ ...clip, flagged: true }).viewPoints, 0);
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
    points: penalty.points, created_at: penalty.created_at ?? null, day: penalty.day ?? null };
  const accepted = clipEventPlan("user", "campaign", [change("approved")], [saved]);
  assert.equal(accepted.total, 0);
  assert.equal(accepted.changes.length, 1);
  assert.equal(accepted.changes[0].id, penalty.id);
  assert.equal(accepted.changes[0].points, 0);
  const retried = clipEventPlan("user", "campaign", [change("approved")], [{ ...saved, points: 0 }]);
  assert.equal(retried.total, 0);
  assert.equal(retried.changes.length, 0);
});

test("a finished mission waits for its claim, the progress is written once", () => {
  const clips: Activity["records"] = [{
    id: "clip", campaignId: "campaign", status: "posted", approved: true, firstPass: true, awarded: 0,
    day: null, postedDay: null, artist: "nova", ownAngle: false, violation: false, score: null, verified: 10001, flagged: false, unpaid: false,
  }];
  const missions = [{ id: "views", code: "ten_k", target: 10000 }, { id: "rank", code: "top_ten", target: 1 }];
  const changed = missionProgress("me", clips, 11, missions, []);
  assert.deepEqual(changed.map((row) => [row.mission_id, row.progress, !!row.completed_at]),
    [["views", 10000, true], ["rank", 0, false]]);
  const saved = changed.map((row) => ({ mission_id: row.mission_id!, progress: row.progress!, completed_at: row.completed_at! }));
  assert.deepEqual(missionProgress("me", clips, 11, missions, saved), []);
  assert.equal(missionProgress("me", clips, 10, missions, saved).length, 1);
  assert.equal(missionProgress("me", [], 1, missions, [])[1].completed_at, null);
});

test("calendar days in Bucharest", () => {
  assert.equal(dayString("2026-12-12T21:59:00Z"), "2026-12-12");
  assert.equal(dayString("2026-12-12T22:00:00Z"), "2026-12-13");
  assert.equal(dayString("2026-12-12T22:30:00Z", -1), "2026-12-12");
});

test("a QR guest post keeps its points and earns no lei", () => {
  const clip = { status: "posted", views: 3000, threshold: 3000, cap: 100000, rate: 10, campaignPoints: 200, firstPass: true };
  const paid = computePoints(clip), guest = computePoints({ ...clip, unpaid: true });
  assert.equal(paid.earnings, 30);
  assert.equal(guest.earnings, 0);
  assert.equal(guest.payable, 0);
  assert.equal(guest.total, paid.total);
  assert.equal(guest.verified, 3000);
});

import assert from "node:assert/strict";
import test from "node:test";
import type { Activity } from "../points/activity";
import { missionProgress } from "./update";

const clip = (verified: number): Activity["records"][number] => ({
  id: "clip", campaignId: "campaign", status: "posted", approved: true, firstPass: true, awarded: 0,
  day: null, postedDay: null, artist: "nova", ownAngle: false, violation: false, score: null, verified, flagged: false, unpaid: false,
});
const missions = [{ id: "views", code: "ten_k", target: 10000 }, { id: "first", code: "first_clip", target: 1 }];
const row = (verified: number) => missionProgress("me", [clip(verified)], 20, missions, [])[0];

test("Zece mii is full only when it is complete", () => {
  assert.deepEqual([row(9000).progress, row(9000).completed_at], [9000, null]);
  // Exactly the target is not "more than 10,000": neither complete nor shown as full.
  assert.deepEqual([row(10000).progress, row(10000).completed_at], [9999, null]);
  assert.equal(row(10001).progress, 10000);
  assert.ok(row(10001).completed_at);
});

test("a mission that asks for at least the target fills at the target", () => {
  const first = missionProgress("me", [clip(0)], 20, missions, [])[1];
  assert.equal(first.progress, 1);
  assert.ok(first.completed_at);
});

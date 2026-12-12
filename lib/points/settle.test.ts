import assert from "node:assert/strict";
import { test } from "node:test";
import { dayString } from "./rules";
import { settlementFor } from "./settle";

const DAY = "2026-12-12";
const days = (count: number) => new Set(Array.from({ length: count }, (_, i) => dayString(DAY, -i)));
const points = [
  { day: DAY, clipper_id: "me", campaign_id: "nova", points: 50 },
  { day: DAY, clipper_id: "me", campaign_id: "radu", points: 70 },
  { day: DAY, clipper_id: "other", campaign_id: "nova", points: 900 },
  { day: "2026-12-11", clipper_id: "me", campaign_id: "nova", points: 900 },
];

test("bonus on the third and the seventh day, from the points of that day only", () => {
  const bonus = (streak: number) => settlementFor("me", DAY, days(streak), points);
  assert.deepEqual([2, 3, 6, 7, 8].map((n) => bonus(n).bonus_points), [0, 24, 24, 60, 60]);
  assert.deepEqual([2, 3, 7].map((n) => bonus(n).multiplier), [1, 1.2, 1.5]);
  assert.equal(bonus(3).base_points, 120);
  assert.equal(bonus(3).campaign_id, "radu");
});

test("a day without a posted clip breaks the streak", () => {
  const broken = days(7);
  broken.delete(dayString(DAY, -2));
  assert.equal(settlementFor("me", DAY, broken, points).streak_length, 2);
  broken.delete(DAY);
  const idle = settlementFor("me", DAY, broken, points);
  assert.deepEqual([idle.streak_length, idle.base_points, idle.bonus_points], [0, 120, 0]);
});

test("the streak crosses a month and the clock change", () => {
  const set = new Set(["2026-10-24", "2026-10-25", "2026-10-26", "2026-11-01", "2026-10-31", "2026-10-30"]);
  assert.equal(settlementFor("me", "2026-10-26", set, []).streak_length, 3);
  assert.equal(settlementFor("me", "2026-11-01", set, []).streak_length, 3);
});

test("a campaign that still runs gets the bonus before one that ended", () => {
  assert.equal(settlementFor("me", DAY, days(3), points, new Set(["radu"])).campaign_id, "nova");
  assert.equal(settlementFor("me", DAY, days(3), points, new Set(["radu", "nova"])).campaign_id, "radu");
});

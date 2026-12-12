import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { DEFAULT_MISSIONS, isSeededCampaign, missingDefaults } from "./defaults";

const NOVA1 = "40000000-0000-4000-8000-000000000001";
const RADU1 = "40000000-0000-4000-8000-000000000002";
const OWN = "7b1f6c1e-52c3-4a55-9d0e-0c8a4f1f2a10";

test("a campaign of a company gets the default missions it does not have yet", () => {
  assert.deepEqual(missingDefaults(OWN, []), [...DEFAULT_MISSIONS]);
  assert.deepEqual(
    missingDefaults(OWN, ["first_clip", "ten_k"]).map(({ code }) => code),
    ["own_angle", "three_week", "top_ten"],
  );
  assert.deepEqual(missingDefaults(OWN, DEFAULT_MISSIONS.map(({ code }) => code)), []);
});

test("a seeded demo campaign keeps the missions of the seed", () => {
  assert.equal(isSeededCampaign(NOVA1), true);
  assert.equal(isSeededCampaign(RADU1.toUpperCase()), true);
  assert.equal(isSeededCampaign(OWN), false);
  // The same block of digits elsewhere in the id is not the seed.
  assert.equal(isSeededCampaign("50000000-0000-4000-8000-000000000001"), false);
  // RADU1 has none in the seed and stays bare.
  assert.deepEqual(missingDefaults(RADU1, []), []);
  assert.deepEqual(missingDefaults(NOVA1, ["first_clip"]), []);
});

test("the migration skips the same campaigns and gives the same missions", () => {
  const sql = readFileSync(
    path.join(process.cwd(), "supabase/migrations/20261213080200_campaign_default_missions.sql"),
    "utf8",
  );
  const skipped = /not like '([0-9a-f-]+)%'/.exec(sql)?.[1];
  assert.ok(skipped);
  assert.equal(isSeededCampaign(`${skipped}000000000004`), true);
  assert.equal(isSeededCampaign(`${skipped.slice(0, -1)}`), false);
  for (const { code, title, description, target, reward_points } of DEFAULT_MISSIONS) {
    assert.ok(
      sql.includes(`('${code}', '${title}', '${description}', ${target}, ${reward_points})`),
      code,
    );
  }
});

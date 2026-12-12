import assert from "node:assert/strict";
import { mkdtemp, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { removeTemp, staleTemp } from "./temp";

const HOUR = 60 * 60 * 1000;

test("only old working folders are swept, never the cache of sources", () => {
  const now = 100 * HOUR;
  const entries = [
    { name: "clipescu-clip-a1B2c3", modified: now - 7 * HOUR },
    { name: "clipescu-review-x", modified: now - 7 * HOUR },
    { name: "clipescu-audio-y", modified: now - HOUR },
    { name: "clipescu-pieces-z", modified: now - 30 * HOUR },
    { name: "clipescu-sources", modified: now - 99 * HOUR },
    { name: "other-app", modified: 0 },
  ];
  assert.deepEqual(staleTemp(entries, now), [
    "clipescu-clip-a1B2c3", "clipescu-review-x", "clipescu-pieces-z",
  ]);
});

test("removing a working folder never throws, also when it is already gone", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "clipescu-test-"));
  await writeFile(path.join(dir, "clip.mp4"), "x");
  await removeTemp(dir);
  await assert.rejects(stat(dir));
  await removeTemp(dir);
});

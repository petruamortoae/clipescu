import assert from "node:assert/strict";
import { test } from "node:test";
import { hold, isHeld, prunable, releasingFiles } from "./cache";

const files = ["a.mp4", "b.mp4", "c.mp4", "d.mp4.part", "e.mp4"].map((file, index) => ({
  file,
  used: index,
}));

test("the oldest files go, but not a running download or a file a job reads", () => {
  assert.deepEqual(prunable(files, 2, () => false), ["b.mp4", "a.mp4"]);
  assert.deepEqual(prunable(files, 2, (file) => file === "a.mp4"), ["b.mp4"]);
  assert.deepEqual(prunable(files, 4, () => false), []);
});

test("a file is held until every job that took it has ended", async () => {
  let endFirst = () => {};
  const first = releasingFiles(async () => {
    hold("a.mp4");
    await new Promise<void>((resolve) => (endFirst = resolve));
  });
  await releasingFiles(async () => {
    hold("a.mp4");
    hold("b.mp4");
    assert.deepEqual(prunable(files, 0), ["e.mp4", "c.mp4"]);
  });
  // The second job ended, the first still reads a.mp4.
  assert.equal(isHeld("a.mp4"), true);
  assert.equal(isHeld("b.mp4"), false);
  endFirst();
  await first;
  assert.equal(isHeld("a.mp4"), false);

  await assert.rejects(
    releasingFiles(async () => {
      hold("c.mp4");
      throw new Error("job failed");
    }),
  );
  assert.equal(isHeld("c.mp4"), false);
  // Outside a job nothing would ever release the file.
  hold("e.mp4");
  assert.equal(isHeld("e.mp4"), false);
});

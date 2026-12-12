import assert from "node:assert/strict";
import { test } from "node:test";
import { heardLanguage, languageCode, settleLanguage } from "./transcribe";

test("the language Whisper names becomes the code the next request needs", () => {
  assert.equal(languageCode("romanian"), "ro");
  assert.equal(languageCode(" English "), "en");
  assert.equal(languageCode("ro"), "ro");
  // Unknown: the piece settles nothing.
  assert.equal(languageCode("klingon"), undefined);
  assert.equal(languageCode(undefined), undefined);
  assert.equal(languageCode("constructor"), undefined);
});

const words = (count: number) => Array.from({ length: count }, () => ({}));

test("a piece is believed only with enough words and a known language", () => {
  assert.equal(heardLanguage({ words: words(8), detected: "english" }), "en");
  assert.equal(heardLanguage({ words: words(7), detected: "english" }), undefined);
  assert.equal(heardLanguage({ words: words(40), detected: "klingon" }), undefined);
  assert.equal(heardLanguage({ words: words(40) }), undefined);
});

test("Romanian settles at once, another language needs a second piece", () => {
  assert.equal(settleLanguage([], 5), undefined);
  assert.equal(settleLanguage(["ro"], 5), "ro");
  assert.equal(settleLanguage(["en"], 5), undefined);
  assert.equal(settleLanguage(["en", "en"], 5), "en");
  // They disagree: Romanian when one says so, otherwise the second.
  assert.equal(settleLanguage(["en", "ro"], 5), "ro");
  assert.equal(settleLanguage(["en", "fr"], 5), "fr");
  // A single piece has nobody to ask.
  assert.equal(settleLanguage(["en"], 1), "en");
  assert.equal(settleLanguage([], 1), undefined);
});

test("a kept answer is not asked for again, and a broken folder changes nothing", async () => {
  const { mkdtemp, rm, writeFile } = await import("node:fs/promises");
  const os = await import("node:os");
  const path = await import("node:path");
  const { remembered } = await import("./transcribe");
  const dir = await mkdtemp(path.join(os.tmpdir(), "clipescu-test-"));
  try {
    let asked = 0;
    const ask = async () => ({ words: ["salut"], call: ++asked });
    const keep = path.join(dir, "pieces");
    assert.deepEqual(await remembered(keep, "a", ask), { words: ["salut"], call: 1 });
    assert.deepEqual(await remembered(keep, "a", ask), { words: ["salut"], call: 1 });
    assert.deepEqual(await remembered(keep, "b", ask), { words: ["salut"], call: 2 });
    // Nothing is kept without a folder.
    assert.equal((await remembered(undefined, "a", ask)).call, 3);
    // A half-written answer is asked for again.
    await writeFile(path.join(keep, "c.json"), '{"words":');
    assert.equal((await remembered(keep, "c", ask)).call, 4);
    // A folder that cannot exist (its parent is a file) only loses the saving.
    await writeFile(path.join(dir, "file"), "x");
    assert.equal((await remembered(path.join(dir, "file", "pieces"), "a", ask)).call, 5);
    // A failed request is not kept: the next run asks again.
    await assert.rejects(remembered(keep, "d", () => Promise.reject(new Error("network"))));
    assert.equal((await remembered(keep, "d", ask)).call, 6);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

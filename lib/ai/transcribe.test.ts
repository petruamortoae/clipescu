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

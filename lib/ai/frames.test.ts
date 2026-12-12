import assert from "node:assert/strict";
import { test } from "node:test";
import { frameTimes } from "./frames";
import { retryDelay, withImages } from "./llm";
import { pieceKey } from "./transcribe";

test("frames are spread over the whole clip, away from its first and last moment", () => {
  assert.deepEqual(frameTimes(30, 5), [3, 9, 15, 21, 27]);
  assert.deepEqual(frameTimes(15.5, 1), [7.75]);
  assert.deepEqual(frameTimes(0, 5), []);
  assert.deepEqual(frameTimes(Number.NaN, 5), []);
  assert.deepEqual(frameTimes(30, 0), []);
});

test("pictures follow the text in one user turn, at low detail", () => {
  const [turn] = withImages("look", ["data:image/jpeg;base64,AAAA", "data:image/jpeg;base64,BBBB"]);
  assert.equal(turn.role, "user");
  assert.deepEqual(turn.content, [
    { type: "input_text", text: "look" },
    { type: "input_image", image_url: "data:image/jpeg;base64,AAAA", detail: "low" },
    { type: "input_image", image_url: "data:image/jpeg;base64,BBBB", detail: "low" },
  ]);
});

test("the wait between tries grows and has a ceiling", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(retryDelay), [1000, 4000, 9000, 15_000, 15_000]);
});

test("a piece of audio is found again only when it is asked in the same way", () => {
  const audio = new Uint8Array([1, 2, 3]);
  const key = pieceKey(audio, ["NOVA"], "ro", "whisper-1");
  assert.equal(key, pieceKey(new Uint8Array([1, 2, 3]), ["NOVA"], "ro", "whisper-1"));
  assert.match(key, /^[0-9a-f]{64}$/);
  for (const other of [
    pieceKey(new Uint8Array([1, 2, 4]), ["NOVA"], "ro", "whisper-1"),
    pieceKey(audio, ["NOVA", "Miez"], "ro", "whisper-1"),
    // Without a language the model detects it, and the answer says which.
    pieceKey(audio, ["NOVA"], undefined, "whisper-1"),
    pieceKey(audio, ["NOVA"], "ro", "other-model"),
  ]) {
    assert.notEqual(other, key);
  }
});

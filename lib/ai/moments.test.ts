import assert from "node:assert/strict";
import { test } from "node:test";
import { captionLines } from "@/lib/video/captions";
import { cutWords, totalLength } from "@/lib/video/segments";
import { fitCollage } from "./moments";
import type { Sentence } from "./sentences";

/** Twenty sentences of five seconds, with one second between them. */
const sentences: Sentence[] = Array.from({ length: 20 }, (_, i) => ({
  start: i * 6, end: i * 6 + 5, text: `Propoziția ${i}.`,
}));
const fit = (parts: [number, number][], hidden = [] as { start: number; end: number }[]) =>
  fitCollage(sentences, parts, 120, hidden);

test("pieces come in the order of the video, with air around the words", () => {
  assert.deepEqual(fit([[10, 11], [2, 2], [6, 6]]), [
    { start: 11.85, end: 17.35 },
    { start: 35.85, end: 41.35 },
    { start: 59.85, end: 71.35 },
  ]);
});

test("pieces that touch or overlap become one", () => {
  assert.equal(fit([[2, 3], [4, 5]])?.length, 1);
  assert.equal(fit([[2, 4], [3, 5]])?.length, 1);
});

test("a collage is never longer than 45 or shorter than 15 seconds", () => {
  for (const parts of [
    [[0, 5], [8, 12], [15, 19]], [[0, 0], [10, 10]], [[0, 0], [19, 19]], [[0, 0], [3, 3], [6, 6], [9, 9], [12, 12]],
    [[0, 19], [4, 4]],
  ] as [number, number][][]) {
    const pieces = fit(parts);
    assert.ok(pieces);
    const total = totalLength(pieces);
    assert.ok(total >= 15 && total <= 45.01, `${total} s`);
  }
});

test("nothing comes from a hidden moment, not even when a piece has to grow", () => {
  const hidden = [{ start: 6, end: 11 }, { start: 59, end: 66 }];
  const pieces = fit([[2, 2], [14, 14]], hidden);
  assert.ok(pieces);
  for (const piece of pieces) {
    for (const range of hidden) assert.ok(piece.end <= range.start + 0.5 || piece.start >= range.end - 0.5);
  }
  assert.equal(fit([[1, 1]], hidden), null);
  assert.equal(fit([[2, 2], [10, 10], [14, 14]], hidden), null);
});

test("sentences that do not exist are ignored", () => {
  assert.equal(fit([[30, 31]]), null);
  assert.equal(fit([[-2, 1]]), null);
});

test("sentences without a pause still reach 15 seconds", () => {
  const tight = Array.from({ length: 30 }, (_, i) => ({ start: i * 4.8, end: (i + 1) * 4.8, text: "Da." }));
  const pieces = fitCollage(tight, [[2, 2], [10, 10], [20, 20]], 144);
  assert.ok(pieces && totalLength(pieces) >= 15);
});

test("music between two pieces stays out", () => {
  const apart = sentences.map((item, i) => (i > 3 ? { ...item, start: item.start + 19, end: item.end + 19 } : item));
  const pieces = fitCollage(apart, [[2, 3], [4, 5]], 140);
  assert.equal(pieces?.length, 2);
  assert.ok(totalLength(pieces) < 25);
});

test("a caption never runs over a cut", () => {
  const words = ["am", "plecat", "acasă", "Nu", "vreau."].map((word, i) => ({ word, start: i, end: i + 0.9 }));
  const lines = captionLines(cutWords(words, [{ start: 0, end: 3 }, { start: 3, end: 5 }]));
  assert.deepEqual(lines.map((line) => line.map(({ word }) => word)), [["am", "plecat", "acasă"], ["Nu", "vreau."]]);
});

test("words get the times of the finished clip", () => {
  const words = [
    { word: "unu", start: 1, end: 2 }, { word: "doi", start: 5, end: 6 }, { word: "trei", start: 11, end: 12 },
  ];
  assert.deepEqual(cutWords(words, [{ start: 0.5, end: 2.5 }, { start: 10, end: 13 }]), [
    { word: "unu", start: 0.5, end: 1.5 }, { word: "trei", start: 3, end: 4, joint: true },
  ]);
});

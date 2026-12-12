import assert from "node:assert/strict";
import { test } from "node:test";
import { requestSignal } from "@/lib/ai/llm";
import { PICTURE_MS, withVisual, within } from "@/lib/review/judge";
import { decide, parseVerdict, type VerdictRow } from "@/lib/review/rules";

const passed: VerdictRow[] = [
  { rule: "format", pass: true, detail: "Vertical, 30 de secunde." },
  { rule: "credits", pass: true, detail: "ok" },
  { rule: "ad_label", pass: true, detail: "ok" },
  { rule: "from_material", pass: true, detail: "ok" },
  { rule: "duplicate", pass: true, detail: "ok" },
  { rule: "meaning", pass: true, detail: "ok" },
  { rule: "banned", pass: true, detail: "Fără alte branduri, politică sau atacuri." },
];
const logo = { result: "fail" as const, detail: "La secunda 12 apare sigla altui brand. Scoate-o." };

test("without an answer about the picture, or with a clean one, the review is as before", () => {
  assert.equal(withVisual(passed, null), passed);
  assert.equal(withVisual(passed, { result: "pass", detail: "" }), passed);
  assert.equal(decide(parseVerdict(withVisual(passed, null))).status, "approved");
});

test("a find or a doubt in the picture sends the clip to a person, through banned only", () => {
  for (const visual of [logo, { result: "unsure" as const, detail: "" }]) {
    const rows = withVisual(passed, visual);
    assert.deepEqual(
      rows.filter((row) => row.pass !== true).map((row) => row.rule),
      ["banned"],
    );
    assert.equal(rows.find((row) => row.rule === "banned")?.pass, null);
    assert.equal(decide(parseVerdict(rows)).status, "human_review");
  }
  assert.match(decide(parseVerdict(withVisual(passed, logo))).verdict_reason, /sigla altui brand/);
  // The usual sentence when the model gave none.
  assert.match(
    decide(parseVerdict(withVisual(passed, { result: "unsure", detail: " " }))).verdict_reason,
    /În imagine/,
  );
});

test("what sound and caption decided about banned is never softened or replaced", () => {
  const failed = passed.map((row) =>
    row.rule === "banned" ? { ...row, pass: false, detail: "Descrierea face reclamă altui brand." } : row,
  );
  assert.deepEqual(withVisual(failed, logo), failed);
  assert.equal(decide(parseVerdict(withVisual(failed, { result: "pass", detail: "" }))).status, "rejected");
  const undecided = passed.map((row) => (row.rule === "banned" ? { ...row, pass: null } : row));
  assert.deepEqual(withVisual(undecided, logo), undecided);
});

test("when sound and caption were not judged, the picture still reaches the rule", () => {
  const rows = withVisual(passed.filter((row) => row.rule !== "banned"), logo);
  assert.equal(rows.length, passed.length);
  assert.deepEqual(rows.at(-1), { rule: "banned", pass: null, detail: logo.detail });
});

test("a look at the picture that is ready in time is used", async () => {
  assert.deepEqual(await within(1000, null, async () => logo), logo);
  // No look at all (no frames, no answer) is not the deadline, and is not waited for.
  assert.equal(await within(1000, "late", async () => null), null);
});

test("the review goes on without a look at the picture that takes too long", async () => {
  let aborted = false;
  const started = Date.now();
  const seen = await within(30, null, (signal) => {
    signal.addEventListener("abort", () => (aborted = true));
    return new Promise<typeof logo>((resolve) => setTimeout(() => resolve(logo), 2000).unref());
  });
  assert.equal(seen, null);
  // The request to the model is ended, and the review did not wait for it.
  assert.equal(aborted, true);
  assert.ok(Date.now() - started < 1000);
  assert.equal(decide(parseVerdict(withVisual(passed, seen))).status, "approved");
});

test("a look at the picture that fails late is dropped, one that fails in time is passed on", async () => {
  const late = within(20, null, (signal) =>
    new Promise<never>((_resolve, reject) =>
      signal.addEventListener("abort", () => reject(signal.reason)),
    ),
  );
  assert.equal(await late, null);
  await assert.rejects(
    within(1000, null, () => Promise.reject(new Error("stopping"))),
    /stopping/,
  );
});

test("the look at the picture has a short deadline, and a request ends with it", () => {
  assert.ok(PICTURE_MS >= 10_000 && PICTURE_MS <= 15_000);
  const deadline = new AbortController();
  const signal = requestSignal(60_000, deadline.signal);
  assert.equal(signal.aborted, false);
  deadline.abort(new Error("late"));
  assert.equal(signal.aborted, true);
  assert.equal(requestSignal(60_000).aborted, false);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { clipperTips } from "./tips";

const rows = [
  { title: "Fă clipuri cu momente amuzante", body: "Oamenii văd în medie 62% din clip, față de 48% la restul." },
  { title: "Date insuficiente: deschidere", body: "E nevoie de cel puțin 5 clipuri de un fel." },
  { title: "Ține clipul între 15 și 20 de secunde", body: "Un clip aduce estimat 2.517 ascultări, la un tarif de 10 lei." },
  { title: "Postează pe TikTok seara", body: "3% îl distribuie după ora 19." },
  { title: "Evită momentele lente", body: "45% pleacă în primele 3 secunde." },
  { title: "Al șaselea", body: "Nu mai încape." },
];

test("keeps at most four points and skips the ones without data", () => {
  const tips = clipperTips(rows);
  assert.deepEqual(tips.map(({ title }) => title), [
    "Fă clipuri cu momente amuzante",
    "Ține clipul între 15 și 20 de secunde",
    "Postează pe TikTok seara",
    "Evită momentele lente",
  ]);
});

test("the four rows the database gives: a point without data is not replaced", () => {
  // campaign_tips cuts to the first 4 points, so the fifth ("avoid") never arrives.
  assert.deepEqual(clipperTips(rows.slice(0, 4)).map(({ title }) => title), [
    "Fă clipuri cu momente amuzante",
    "Ține clipul între 15 și 20 de secunde",
    "Postează pe TikTok seara",
  ]);
});

test("a text with money is left out, the title stays", () => {
  assert.equal(clipperTips(rows)[1].text, null);
  assert.equal(clipperTips(rows)[0].text, rows[0].body);
});

test("a title with money, a handle or a link drops the point", () => {
  assert.deepEqual(clipperTips([
    { title: "Plătește 500 RON pe clip", body: "x" },
    { title: "Fă ca @andrei", body: "x" },
    { title: "Vezi https://exemplu.ro", body: "x" },
  ]), []);
});

test("words that only look like money pass", () => {
  const [tip] = clipperTips([{ title: "Postează pe platforma TikTok", body: "Câștigă atenția: electronii nu contează." }]);
  assert.equal(tip.title, "Postează pe platforma TikTok");
  assert.notEqual(tip.text, null);
  for (const text of ["Costă 10 lei", "plata la final", "plătește mai mult", "5.000 RON", "buget mare", "20€"]) {
    assert.equal(clipperTips([{ title: "Titlu", body: text }])[0].text, null, text);
  }
});

test("bad input gives no tips", () => {
  assert.deepEqual(clipperTips(null), []);
  assert.deepEqual(clipperTips([{ title: 3, body: null }, { title: "   " }]), []);
  assert.deepEqual(clipperTips([{ title: "Deschide cu refrenul", body: 7 }]), [{ title: "Deschide cu refrenul", text: null }]);
});

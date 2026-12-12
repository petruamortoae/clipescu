import assert from "node:assert/strict";
import { test } from "node:test";
import { dayStart, promotes, withoutPromo } from "./limits";

test("the day starts at midnight in Bucharest, in winter and in summer", () => {
  assert.equal(dayStart(new Date("2026-12-12T21:59:00Z")), "2026-12-11T22:00:00.000Z");
  assert.equal(dayStart(new Date("2026-12-12T22:00:00Z")), "2026-12-12T22:00:00.000Z");
  assert.equal(dayStart(new Date("2026-07-01T10:00:00Z")), "2026-06-30T21:00:00.000Z");
  // The clock moves forward on 29 March 2026: that day starts on winter time.
  assert.equal(dayStart(new Date("2026-03-29T12:00:00Z")), "2026-03-28T22:00:00.000Z");
});

test("a URL, an @handle and a hashtag are found, a typo or a number is not", () => {
  for (const text of [
    "Vezi https://exemplu.ro", "intră pe www.exemplu", "exemplu.ro e tare", "bit.ly/abc",
    "Exemplu.ro", "shop.exemplu.com/x", "urmărește @nova", "@nova", "#fyp", "moment #Nova",
  ]) {
    assert.equal(promotes(text), true, text);
  }
  for (const text of [
    "A zis asta pe scenă?!", "Nu. Chiar nu.", "S-a terminat... sau nu", "ora 19.30, pe scenă",
    "nota 9.5 pentru refren", "eu & tu", "Nu mai pot.Eu plec", "cel mai tare moment #1",
    "locul @ 8 seara", "a.ro", "exemplu.roman", "Stai.Nu pleca", "", null,
  ]) {
    assert.equal(promotes(text), false, String(text));
  }
});

test("the token is cut out when at least three words are left", () => {
  assert.equal(withoutPromo("A zis asta pe scenă?!"), "A zis asta pe scenă?!");
  // Untouched texts are not judged by their length.
  assert.equal(withoutPromo("Serios?"), "Serios?");
  assert.equal(withoutPromo("Cel mai tare moment #fyp"), "Cel mai tare moment");
  assert.equal(withoutPromo("A zis asta @nova , pe scenă"), "A zis asta, pe scenă");
  assert.equal(withoutPromo("Tot concertul e pe https://exemplu.ro/live?x=1 #live"), "Tot concertul e pe");
  assert.equal(withoutPromo("Ce a urmat? exemplu.ro/abc. Nimic bun"), "Ce a urmat? Nimic bun");
  assert.equal(withoutPromo("Vezi www.exemplu.ro acum"), null);
  assert.equal(withoutPromo("#fyp #viral"), null);
  assert.equal(withoutPromo("@nova"), null);
});

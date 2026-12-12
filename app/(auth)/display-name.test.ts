import assert from "node:assert/strict";
import { test } from "node:test";
import { displayName, nameLength } from "./display-name";

const ok = (value: unknown, max = 40) => displayName(max).safeParse(value).success;

test("an emoji counts as one character, like char_length in the database", () => {
  assert.equal(nameLength("😀"), 1);
  assert.equal(ok("😀"), false);
  assert.equal(ok("😀😀"), true);
  assert.equal(ok("😀".repeat(40)), true);
  assert.equal(ok("😀".repeat(41)), false);
  assert.equal(ok("😀".repeat(20), 20), true);
  assert.equal(ok("😀".repeat(21), 20), false);
});

test("the length is counted after trim", () => {
  assert.equal(ok("  a  "), false);
  assert.equal(displayName(40).parse("  Ana  "), "Ana");
  assert.equal(ok("a".repeat(40) + "   "), true);
  assert.equal(ok("a".repeat(41)), false);
});

test("control characters and line separators are refused", () => {
  for (const bad of ["a\u0000b", "a\tb", "a\nb", "a\u007fb", "a\u0085b", "a\u2028b", "a\u2029b"]) {
    assert.equal(ok(bad), false, JSON.stringify(bad));
  }
  assert.equal(ok("Ștefan cel Mare"), true);
});

test("the messages reach the form and a missing name is refused", () => {
  const schema = displayName(40, { short: "scurt", long: "lung", invalid: "nepermis" });
  const message = (value: unknown) => schema.safeParse(value).error?.issues[0]?.message;
  assert.equal(message("a"), "scurt");
  assert.equal(message("a".repeat(41)), "lung");
  assert.equal(message("a\nb"), "nepermis");
  assert.equal(ok(undefined), false);
});

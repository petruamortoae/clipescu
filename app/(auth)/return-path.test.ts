import assert from "node:assert/strict";
import { test } from "node:test";
import { returnPath, withReturn } from "./return-path";

test("a campaign page is kept through sign-in", () => {
  const path = "/campanii/0b0e6f4e-5b0a-4c53-9d0e-2f3c1a7b9e10";
  assert.equal(returnPath(path), path);
  assert.equal(withReturn("/login", path), "/login?next=" + encodeURIComponent(path));
  assert.equal(withReturn("/inregistrare", null), "/inregistrare");
});

test("nothing that could leave the site or loop is accepted", () => {
  for (const value of [undefined, null, "", 7, ["/campanii"], "/", "campanii", "//evil.example", "/\\evil.example",
    "https://evil.example", "/campanii//evil.example", "/%2Fevil.example", "/campanii?next=//evil.example",
    "/campanii#x", "/campanii/../login", "/campanii\n", " /campanii", "javascript:alert(1)", "/login",
    "/inregistrare", "/" + "a".repeat(200)]) {
    assert.equal(returnPath(value), null, String(value));
  }
});

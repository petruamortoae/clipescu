import assert from "node:assert/strict";
import { test } from "node:test";
import { joinUrlFor } from "./join-url";

test("the QR points to the campaign and drops query strings and page paths", () => {
  assert.equal(joinUrlFor("NOVA1", "https://demo.example/clasament/NOVA1?sim=1&ecran=1"),
    "https://demo.example/join/NOVA1");
  assert.equal(joinUrlFor("A/B", "http://192.168.8.12:3000"), "http://192.168.8.12:3000/join/A%2FB");
});

test("never offer a phone a local, malformed or credential-bearing QR target", () => {
  for (const origin of [undefined, null, "", "https://", "ftp://demo.example", "http://localhost:3000",
    "http://127.1", "https://app.localhost.", "http://0.0.0.0", "http://[::1]:3000",
    "https://user:pass@demo.example"]) {
    assert.equal(joinUrlFor("NOVA1", origin), null);
  }
});

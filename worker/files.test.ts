import assert from "node:assert/strict";
import { test } from "node:test";

// files.ts opens the database client when it loads. Nothing here calls it.
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://127.0.0.1:1";
process.env.SUPABASE_SERVICE_ROLE_KEY ??= "test";

test("a download goes on from the bytes on disk only when the server agrees", async () => {
  const { resumeAt } = await import("./files");
  // A first request, a server that ignores the range, or a file that was replaced
  // (If-Range did not match): the whole file.
  assert.equal(resumeAt(0, 200, null, false), 0);
  assert.equal(resumeAt(500, 200, null, false), 0);
  assert.equal(resumeAt(500, 200, null, true), 0);
  assert.equal(resumeAt(500, 206, "bytes 500-999/1000", true), 500);
  // Another range than the one asked for would corrupt the file.
  assert.equal(resumeAt(500, 206, "bytes 0-999/1000", true), null);
  assert.equal(resumeAt(500, 206, null, true), null);
  // The drop came after the last byte.
  assert.equal(resumeAt(1000, 416, "bytes */1000", true), "done");
  assert.equal(resumeAt(1200, 416, "bytes */1000", true), null);
  assert.equal(resumeAt(0, 416, "bytes */0", true), null);
  assert.equal(resumeAt(0, 404, null, true), null);
  assert.equal(resumeAt(500, 503, null, true), null);
});

test("bytes of another version of the file, or of an unknown one, are never continued", async () => {
  const { resumeAt } = await import("./files");
  // The company uploaded again to the same path and the server ignored If-Range,
  // or the answer does not say which version it is.
  assert.equal(resumeAt(500, 206, "bytes 500-999/1000", false), null);
  // The new file happens to be as long as what is on disk.
  assert.equal(resumeAt(1000, 416, "bytes */1000", false), null);
});

test("the rest of a file is asked for only against the version the bytes are from", async () => {
  const { rangeHeaders, versionOf } = await import("./files");
  assert.equal(rangeHeaders(0, '"abc"'), undefined);
  // No note about the version: the whole file again.
  assert.equal(rangeHeaders(500, null), undefined);
  assert.equal(rangeHeaders(500, ""), undefined);
  assert.deepEqual(rangeHeaders(500, '"abc"'), { range: "bytes=500-", "if-range": '"abc"' });
  const changed = "Sat, 12 Dec 2026 10:00:00 GMT";
  assert.deepEqual(rangeHeaders(500, changed), { range: "bytes=500-", "if-range": changed });
  // If-Range may not carry a weak ETag: the answer is compared instead.
  assert.deepEqual(rangeHeaders(500, 'W/"abc"'), { range: "bytes=500-" });

  assert.equal(versionOf(new Headers({ etag: '"abc"', "last-modified": changed })), '"abc"');
  assert.equal(versionOf(new Headers({ "last-modified": changed })), changed);
  assert.equal(versionOf(new Headers({ etag: " " })), null);
  assert.equal(versionOf(new Headers()), null);
});

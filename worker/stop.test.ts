import assert from "node:assert/strict";
import { test } from "node:test";
import { isStopping, requestStop, stoppingSoon } from "./stop";

test("an error that comes just before the stop signal is still seen as a stop", async () => {
  assert.equal(await stoppingSoon(5), false);
  // The signal arrives while the error waits.
  const asked = stoppingSoon(50);
  requestStop();
  assert.equal(await asked, true);
  assert.equal(isStopping(), true);
  // Once stopping, nothing waits any more.
  const started = Date.now();
  assert.equal(await stoppingSoon(5000), true);
  assert.ok(Date.now() - started < 1000);
});

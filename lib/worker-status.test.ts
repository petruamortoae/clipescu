import assert from "node:assert/strict";
import { test } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { workerAlive } from "./worker-status";

const client = (answer: unknown, calls: string[] = []) =>
  ({
    rpc: async (name: string) => {
      calls.push(name);
      return answer;
    },
  }) as unknown as SupabaseClient<Database>;

test("workerAlive passes on the yes or no of the database", async () => {
  const calls: string[] = [];
  assert.equal(await workerAlive(client({ data: true, error: null }, calls)), true);
  assert.equal(await workerAlive(client({ data: false, error: null }, calls)), false);
  // The database decides with its own clock: nothing but the function is asked.
  assert.deepEqual(calls, ["worker_alive", "worker_alive"]);
});

test("workerAlive: no beat ever written is unknown, not a pause", async () => {
  assert.equal(await workerAlive(client({ data: null, error: null })), null);
});

test("workerAlive: an error or an odd answer is unknown", async () => {
  assert.equal(await workerAlive(client({ data: null, error: { message: "no function" } })), null);
  assert.equal(await workerAlive(client({ data: "2026-12-13T10:00:00Z", error: null })), null);
  assert.equal(await workerAlive(client({ data: [], error: null })), null);
  const broken = { rpc: () => { throw new Error("offline"); } } as unknown as SupabaseClient<Database>;
  assert.equal(await workerAlive(broken), null);
});

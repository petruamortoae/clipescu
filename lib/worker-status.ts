import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

// The sign of life of the worker (migration 20261213090600_worker_heartbeat.sql).
// No secrets and no server-only imports here: the worker, the server and the pages share it.

/**
 * How often the worker writes. The database counts the worker as off after 90 seconds
 * without a beat (public.worker_alive), so two lost beats are still fine.
 */
export const HEARTBEAT_MS = 25_000;

/** Shown in place of the generic "slower than usual" messages. Never a command, never a tool name. */
export const WORKER_PAUSED_MESSAGE =
  "Prelucrarea e în pauză acum. Cererea ta rămâne în coadă și pornește singură când prelucrarea repornește.";

/** Until `npm run types` knows them. Only what this feature reads and writes. */
export type HeartbeatDatabase = {
  public: {
    Tables: {
      worker_heartbeat: {
        Row: { id: boolean; seen_at: string };
        Insert: { id?: boolean; seen_at?: string };
        Update: { id?: boolean; seen_at?: string };
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      worker_alive: { Args: Record<never, never>; Returns: boolean | null };
    };
  };
};

const heartbeatDb = (db: SupabaseClient<Database>) => db as unknown as SupabaseClient<HeartbeatDatabase>;

/** For the worker only: the service role writes the beat. Signed-in users cannot read the table. */
export const heartbeatTable = (db: SupabaseClient<Database>) => heartbeatDb(db).from("worker_heartbeat");

/**
 * True when the worker wrote in the last 90 seconds, false when its last beat is older.
 * Null when it cannot be known: no beat was ever written (the worker may run code from
 * before the heartbeat), the read failed, or the migration is not applied yet. On null the
 * caller keeps its generic message instead of claiming a pause.
 * The database compares the beat with its own clock (public.worker_alive), so the clock of
 * this server plays no part.
 * `db` is the client of a signed-in user, or the service role client on the server.
 */
export async function workerAlive(db: SupabaseClient<Database>): Promise<boolean | null> {
  try {
    const { data, error } = await heartbeatDb(db).rpc("worker_alive");
    if (error) return null;
    return typeof data === "boolean" ? data : null;
  } catch {
    return null;
  }
}

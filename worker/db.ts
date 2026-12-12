import { createAdminClient } from "@/lib/supabase/admin";

/** Service role client, shared by all handlers. */
export const db = createAdminClient();

type Failure = { message: string; code?: string };

/**
 * Runs a database call again while the network is down. Postgres errors have a code
 * and are final; "fetch failed" and gateway errors have none. A call may have
 * reached the database even if its answer was lost, so it must be safe to repeat.
 */
async function call<T extends { error: Failure | null }>(
  query: () => PromiseLike<T>,
  attempts: number,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const result = await query();
    if (!result.error) return result;
    if (result.error.code || attempt >= attempts) {
      throw new Error(`Database: ${result.error.message}`);
    }
    await new Promise((resolve) => setTimeout(resolve, Math.min(attempt, 5) * 1000));
  }
}

/** Returns the data of a Supabase call, or throws its error. */
export async function must<T>(
  query: () => PromiseLike<{ data: T; error: Failure | null }>,
  attempts = 6,
): Promise<NonNullable<T>> {
  const { data } = await call(query, attempts);
  if (data === null || data === undefined) throw new Error("Database: no row returned");
  return data;
}

/** For writes whose result is not needed. */
export async function write(
  query: () => PromiseLike<{ error: Failure | null }>,
  attempts = 6,
): Promise<void> {
  await call(query, attempts);
}

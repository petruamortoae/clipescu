import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { supabaseServiceRoleKey, supabaseUrl } from "./env";

/**
 * Service role client. Bypasses RLS: check the caller's role yourself first.
 * Server actions, route handlers, the worker and seed scripts only.
 *
 * This file does not import "server-only" because that package throws when
 * loaded by plain Node, and the worker and the seed scripts run under tsx.
 */
export function createAdminClient() {
  if (typeof window !== "undefined") {
    throw new Error("createAdminClient must never run in the browser.");
  }
  return createClient<Database>(supabaseUrl(), supabaseServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

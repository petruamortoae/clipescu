import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Display names by clipper id. Companies cannot read profiles, so this uses the
 * service role: pass only ids from rows the caller was allowed to read.
 */
export async function clipperNames(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data } = await createAdminClient()
    .from("profiles")
    .select("id, display_name")
    .in("id", [...new Set(ids)]);
  return new Map(data?.map(({ id, display_name }) => [id, display_name]));
}

import { isAuthPath } from "@/lib/supabase/roles";

/**
 * A path inside this app to return to after sign-in, or null.
 * Only plain path segments pass: no host, scheme, backslash, dot, query or encoding,
 * so the value can never leave the site.
 */
export function returnPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 200) return null;
  if (!/^\/[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/.test(value) || isAuthPath(value)) return null;
  return value;
}

/** The same auth page address, keeping a valid return path. */
export function withReturn(page: "/login" | "/inregistrare", next: string | null): string {
  return next ? page + "?next=" + encodeURIComponent(next) : page;
}

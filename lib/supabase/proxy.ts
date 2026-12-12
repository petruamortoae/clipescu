import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { supabaseAnonKey, supabaseUrl } from "./env";
import { homeForRole, isAuthPath, rolesForPath } from "./roles";

/** Refreshes the session cookie on every request and redirects by role (R1.5, R1.9). */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers)) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Keep this call right after the client is created: it refreshes the token.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  const { pathname } = request.nextUrl;
  const allowed = rolesForPath(pathname);
  const onAuthPage = isAuthPath(pathname);
  if (!allowed && !onAuthPage) return response;

  // A redirect must carry the refreshed cookies, or the user is logged out.
  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    const redirect = NextResponse.redirect(url);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    for (const key of ["cache-control", "expires", "pragma"]) {
      const value = response.headers.get(key);
      if (value) redirect.headers.set(key, value);
    }
    return redirect;
  };

  if (!claims) return onAuthPage ? response : redirectTo("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", claims.sub)
    .maybeSingle();

  if (onAuthPage) {
    // QR guests may still open the sign-up page to create a real account.
    return profile && !claims.is_anonymous ? redirectTo(homeForRole(profile.role)) : response;
  }
  if (!profile) return redirectTo("/login");
  return allowed!.includes(profile.role) ? response : redirectTo(homeForRole(profile.role));
}

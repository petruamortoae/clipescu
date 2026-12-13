"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { homeForRole, type Role } from "@/lib/supabase/roles";
import { createClient } from "@/lib/supabase/server";

// The jury accounts of supabase/jury-accounts.ts, plus the group admin of the demo, asked for by the team
// on 13 December 2026 so the jury can see the admin area too.
const ACCOUNTS: Record<string, { email: string; role: Role }> = {
  admin: { email: "grup@clipescu.test", role: "group_admin" },
  companie: { email: "companie@juriu.test", role: "company" },
  clipper1: { email: "clipper1@juriu.test", role: "clipper" },
  clipper2: { email: "clipper2@juriu.test", role: "clipper" },
  clipper3: { email: "clipper3@juriu.test", role: "clipper" },
};

/**
 * Signs the visitor in as one of the jury accounts, without a password on the page: the server
 * asks Auth for a one-time token of that account and spends it at once for this browser.
 */
export async function enterAs(form: FormData) {
  const account = ACCOUNTS[String(form.get("account"))];
  if (!account) redirect("/juriu?eroare=1");
  const { data, error } = await createAdminClient().auth.admin
    .generateLink({ type: "magiclink", email: account.email });
  const token = data?.properties?.hashed_token;
  if (error || !token) redirect("/juriu?eroare=1");
  const supabase = await createClient();
  const { error: failed } = await supabase.auth.verifyOtp({ token_hash: token, type: "magiclink" });
  if (failed) redirect("/juriu?eroare=1");
  redirect(homeForRole(account.role));
}

"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  // This device only; a colleague on the same demo account stays signed in.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

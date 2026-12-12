import { createClient } from "@/lib/supabase/server";
import { AuthForm } from "../auth-form";
import { returnPath } from "../return-path";

export const metadata = { title: "Înregistrare" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const [{ next }, db] = await Promise.all([searchParams, createClient()]);
  // A QR guest keeps the account: the form asks only for the e-mail and the password.
  const { data: session } = await db.auth.getClaims();
  const guest = session?.claims.is_anonymous === true
    ? (await db.from("profiles").select("display_name").eq("id", session.claims.sub)
      .eq("is_guest", true).eq("role", "clipper").maybeSingle()).data
    : null;
  return <AuthForm mode="signup" next={returnPath(next)} guestName={guest?.display_name ?? null} />;
}

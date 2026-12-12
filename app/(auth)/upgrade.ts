import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";

/** "failed": Auth already holds the e-mail and the password, only the profile flag is left. */
export type Upgrade = "done" | "confirm" | "failed";

/**
 * Clears profiles.is_guest once Auth itself says the account is a real one: not anonymous, with
 * a confirmed e-mail. Accounts cannot update their own profile row (RLS), so the service role
 * writes it, and only for the id the caller took from a verified session.
 */
export async function promoteGuest(userId: string, admin = createAdminClient()): Promise<Upgrade> {
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user) return "failed";
  const { user } = data;
  if (user.is_anonymous || !user.email || !user.email_confirmed_at) return "confirm";
  const { error: saveError } = await admin.from("profiles").update({ is_guest: false })
    .eq("id", userId).eq("role", "clipper").eq("is_guest", true);
  return saveError ? "failed" : "done";
}

/**
 * Turns the anonymous QR guest behind `session` into an e-mail account. The user id stays the
 * same, so the points, the stats and the place in the ranking stay too.
 * Returns the Auth error code when Auth refuses; nothing was changed then.
 *
 * Safe to call again after any failure: it starts from what Auth holds now, not from the token.
 */
export async function upgradeGuest(
  session: SupabaseClient<Database>, userId: string, email: string, password: string,
): Promise<Upgrade | { code: string | undefined }> {
  const { data, error } = await session.auth.getUser();
  if (error || data.user?.id !== userId) return { code: error?.code };
  const { user } = data;

  if (user.is_anonymous) {
    // One request as the guest. Auth validates both fields before it writes, sets the password
    // keeping this session, then sets the e-mail (confirmations off) or sends the link for it
    // (confirmations on), all in one transaction. A password alone is refused for a guest.
    const { error: updateError } = await session.auth.updateUser({ email, password });
    if (updateError?.code === "same_password") {
      // A second try while the confirmation link is pending: the password is in, send the link again.
      const { error: emailError } = await session.auth.updateUser({ email });
      if (emailError) return { code: emailError.code };
    } else if (updateError) {
      return { code: updateError.code };
    }
  } else {
    // An earlier try got the e-mail in and stopped before the profile was updated.
    if (user.email?.toLowerCase() !== email.toLowerCase()) return { code: "guest_email_set" };
    const { error: passwordError } = await session.auth.updateUser({ password });
    if (passwordError && passwordError.code !== "same_password") return { code: passwordError.code };
  }

  const promoted = await promoteGuest(userId);
  return promoted === "failed" ? promoteGuest(userId) : promoted;
}

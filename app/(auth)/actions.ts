"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { homeForRole, rolesForPath } from "@/lib/supabase/roles";
import { createClient } from "@/lib/supabase/server";
import { displayName } from "./display-name";
import { returnPath } from "./return-path";
import { promoteGuest, upgradeGuest } from "./upgrade";

const credentials = z.object({
  email: z.string().trim().pipe(z.email("Introdu o adresă de e-mail validă.")),
  password: z.string().min(1, "Introdu parola."),
});

const registration = credentials.extend({
  // The same rule as the check on profiles.display_name.
  displayName: displayName(40, {
    short: "Introdu numele pe care vrei să îl afișăm, cu cel puțin 2 caractere.",
    long: "Numele poate avea cel mult 40 de caractere.",
    invalid: "Numele conține caractere nepermise.",
  }),
  password: z.string().min(6, "Parola trebuie să aibă cel puțin 6 caractere."),
});

export type AuthState = {
  errors?: Partial<Record<keyof z.infer<typeof registration>, string[]>>;
  message?: string;
  /** Not an error: what the user has to do next. */
  notice?: string;
};

type Session = Awaited<ReturnType<typeof createClient>>;

/** Where a clipper lands: the page asked for, when a clipper may open it. The field comes from the browser. */
function clipperTarget(form: FormData) {
  const next = returnPath(form.get("next"));
  return next && (rolesForPath(next) ?? ["clipper"]).includes("clipper") ? next : homeForRole("clipper");
}

/**
 * The id of the QR guest behind this session, read from the verified token and its own profile row.
 * "unknown" when the token says guest and the profile could not be read: the caller must stop,
 * since a sign-up from here would create a second account and leave the points behind.
 */
async function guestId(supabase: Session) {
  const { data } = await supabase.auth.getClaims();
  if (data?.claims.is_anonymous !== true || !data.claims.sub) return null;
  const { data: profile, error } = await supabase.from("profiles").select("is_guest, role")
    .eq("id", data.claims.sub).maybeSingle();
  if (error) return "unknown";
  return profile?.is_guest && profile.role === "clipper" ? { id: data.claims.sub } : null;
}

/** Sign-up from a QR guest session: the same user gets an e-mail and a password, nothing is created. */
async function keepGuestAccount(supabase: Session, id: string, form: FormData): Promise<AuthState> {
  const parsed = registration.omit({ displayName: true })
    .safeParse({ email: form.get("email") ?? "", password: form.get("password") ?? "" });
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };
  const { email, password } = parsed.data;
  const result = await upgradeGuest(supabase, id, email, password);
  if (typeof result === "object") return authError(result.code);
  if (result === "confirm") {
    return { notice: "Ți-am trimis un e-mail. Deschide linkul din el, apoi autentifică-te cu adresa și parola alese. Punctele rămân ale tale." };
  }
  if (result === "failed") {
    // Auth has the e-mail and the password. The session is left as it is, so the same form
    // finishes the job, and a password login does it too.
    return { message: "Adresa și parola sunt salvate, dar contul nu este încă gata. Apasă din nou „Păstrează punctele”." };
  }
  // The cookie still holds the guest token. A new one says is_anonymous false.
  const refreshed = await supabase.auth.refreshSession();
  if (refreshed.error || refreshed.data.user?.is_anonymous !== false) {
    const signedIn = await supabase.auth.signInWithPassword({ email, password });
    if (signedIn.error) return { notice: "Contul este gata și punctele sunt păstrate. Autentifică-te cu adresa și parola alese." };
  }
  redirect(clipperTarget(form));
}

function authError(code?: string): AuthState {
  switch (code) {
    case "user_already_exists":
    case "email_exists":
      return { errors: { email: ["Există deja un cont cu această adresă. Autentifică-te."] } };
    case "email_address_invalid":
    case "email_address_not_authorized":
      return { errors: { email: ["Nu putem folosi această adresă de e-mail."] } };
    case "invalid_credentials":
      return { errors: { password: ["Adresa de e-mail sau parola este incorectă."] } };
    case "weak_password":
      return { errors: { password: ["Alege o parolă mai puternică."] } };
    case "guest_email_set":
      return { errors: { email: ["Contul tău are deja altă adresă de e-mail. Scrie adresa aleasă prima dată."] } };
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return { message: "Prea multe încercări. Așteaptă puțin și încearcă din nou." };
    default:
      return { message: "Nu am putut accesa contul. Încearcă din nou." };
  }
}

export async function authenticate(
  mode: "login" | "signup",
  _previous: AuthState,
  form: FormData,
): Promise<AuthState> {
  if (mode !== "signup" && mode !== "login") return { message: "Acțiune necunoscută." };
  const values = {
    email: form.get("email") ?? "",
    password: form.get("password") ?? "",
    displayName: form.get("displayName") ?? "",
  };
  const supabase = await createClient();
  if (mode === "signup") {
    const guest = await guestId(supabase);
    if (guest === "unknown") return { message: "Nu am putut citi profilul. Încearcă din nou." };
    if (guest) return keepGuestAccount(supabase, guest.id, form);
  }
  const parsed = mode === "signup" ? registration.safeParse(values) : credentials.safeParse(values);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };

  const { email, password } = parsed.data;
  const displayName = "displayName" in parsed.data ? parsed.data.displayName : undefined;
  const { data, error } = displayName
    ? await supabase.auth.signUp({ email, password, options: { data: { display_name: displayName } } })
    : await supabase.auth.signInWithPassword({ email, password });
  if (error) return authError(error.code);
  if (!data.session || !data.user) {
    return { errors: { email: ["Verifică adresa de e-mail înainte de autentificare."] } };
  }

  const userId = data.user.id;
  const profile = await supabase.from("profiles").select("role, is_guest").eq("id", userId).maybeSingle();
  if (profile.error) return { message: "Nu am putut citi profilul. Încearcă din nou." };

  if (!profile.data) {
    // Also recover an interrupted sign-up. The id comes from Auth and the role is fixed.
    const name = registration.shape.displayName.safeParse(displayName ?? data.user.user_metadata.display_name);
    if (!name.success) return { message: "Profilul lipsește. Cere ajutor organizatorului." };
    const { error: insertError } = await supabase.from("profiles").insert({
      id: userId, display_name: name.data, role: "clipper", is_guest: false,
    });
    if (insertError && insertError.code !== "23505") {
      return { message: "Contul există, dar profilul nu a fost salvat. Autentifică-te din nou." };
    }
  }

  // A QR guest who confirmed the e-mail from the link and signs in for the first time.
  if (profile.data?.is_guest && data.user.is_anonymous === false) await promoteGuest(userId);

  const role = profile.data?.role ?? "clipper";
  // Validated again here: the field comes from the browser. Public pages are a clipper's return target only.
  const next = returnPath(form.get("next"));
  redirect(next && (rolesForPath(next) ?? ["clipper"]).includes(role) ? next : homeForRole(role));
}

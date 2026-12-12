"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { homeForRole, rolesForPath } from "@/lib/supabase/roles";
import { createClient } from "@/lib/supabase/server";
import { displayName } from "./display-name";
import { returnPath } from "./return-path";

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
};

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
  const parsed = mode === "signup" ? registration.safeParse(values) : credentials.safeParse(values);
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };

  const { email, password } = parsed.data;
  const displayName = "displayName" in parsed.data ? parsed.data.displayName : undefined;
  const supabase = await createClient();
  const { data, error } = displayName
    ? await supabase.auth.signUp({ email, password, options: { data: { display_name: displayName } } })
    : await supabase.auth.signInWithPassword({ email, password });
  if (error) return authError(error.code);
  if (!data.session || !data.user) {
    return { errors: { email: ["Verifică adresa de e-mail înainte de autentificare."] } };
  }

  const userId = data.user.id;
  const profile = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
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

  const role = profile.data?.role ?? "clipper";
  // Validated again here: the field comes from the browser. Public pages are a clipper's return target only.
  const next = returnPath(form.get("next"));
  redirect(next && (rolesForPath(next) ?? ["clipper"]).includes(role) ? next : homeForRole(role));
}

// Creates the accounts for the jury, or sets JURY_PASSWORD on them again.
// Run: npm run jury:accounts
// They end in @juriu.test, so `npm run seed:passwords` never touches them, and their
// password does not open the group account.
import { createAdminClient } from "../lib/supabase/admin";

const LABEL_DEMO = "10000000-0000-4000-8000-000000000001";

const ACCOUNTS = [
  { email: "companie@juriu.test", name: "Juriu Companie", role: "company", company_id: LABEL_DEMO },
  // Several clippers: each one has 3 clip requests and 3 uploads a day in NOVA.
  { email: "clipper1@juriu.test", name: "Juriu 1", role: "clipper", company_id: null },
  { email: "clipper2@juriu.test", name: "Juriu 2", role: "clipper", company_id: null },
  { email: "clipper3@juriu.test", name: "Juriu 3", role: "clipper", company_id: null },
] as const;

async function main() {
  const password = process.env.JURY_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error("Set JURY_PASSWORD in .env.local, at least 8 characters.");
  }
  if (password === process.env.SEED_PASSWORD) {
    throw new Error("JURY_PASSWORD must differ from SEED_PASSWORD: that one opens the group account.");
  }

  const supabase = createAdminClient();
  const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;

  for (const { email, name, role, company_id } of ACCOUNTS) {
    let id = data.users.find((user) => user.email === email)?.id;
    if (id) {
      const result = await supabase.auth.admin.updateUserById(id, { password });
      if (result.error) throw result.error;
    } else {
      const result = await supabase.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { display_name: name },
      });
      if (result.error) throw result.error;
      id = result.data.user.id;
    }
    const profile = await supabase.from("profiles").upsert({ id, role, display_name: name, company_id });
    if (profile.error) throw profile.error;
    console.log(`ready: ${email}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

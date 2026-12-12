// Sets SEED_PASSWORD on every seeded @clipescu.test account.
// Run after the seed: npm run seed:passwords
import { createAdminClient } from "../lib/supabase/admin";

async function main() {
  const password = process.env.SEED_PASSWORD;
  if (!password) throw new Error("SEED_PASSWORD is missing from .env.local");

  const supabase = createAdminClient();
  const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;

  const seeded = data.users.filter((user) => user.email?.endsWith("@clipescu.test"));
  if (seeded.length === 0) throw new Error("No seeded users found. Run the seed first.");

  for (const user of seeded) {
    const result = await supabase.auth.admin.updateUserById(user.id, { password });
    if (result.error) throw result.error;
  }
  console.log(`Password set for ${seeded.length} accounts.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

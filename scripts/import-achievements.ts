// The trophy catalogue into the database (shared PRD, section 26.2). Safe to run again.
//   npx tsx --env-file=.env.local scripts/import-achievements.ts
// The table in lib/achievements/catalogue.ts is a copy of docs/Clipescu-Trofee.xlsx. exceljs,
// named in the PRD, cannot open that file, so a change in the sheet has to be copied there too.
import { CATALOGUE, TROPHY_CODES } from "../lib/achievements/catalogue";
import { createAdminClient } from "../lib/supabase/admin";

async function main() {
  const trophies = TROPHY_CODES.map((code, sort) => {
    const { entry = null, ...trophy } = { entry: undefined, ...CATALOGUE[code] };
    return { ...trophy, code, sort, has_entry_condition: entry !== null, entry_text: entry };
  });
  const { error } = await createAdminClient().from("achievements").upsert(trophies);
  if (error) throw new Error(error.message);
  console.log(`${trophies.length} trophies imported`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

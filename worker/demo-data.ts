// Demo numbers from the terminal. /grup/demo does the same from the browser.
//
//   npx tsx --env-file=.env.local worker/demo-data.ts load
//   npx tsx --env-file=.env.local worker/demo-data.ts clean
import { cleanBriefs, cleanDemo, hasOtherData, loadDemo } from "./demo/generate";

async function main() {
  const command = process.argv[2];
  if (command !== "load" && command !== "clean") throw new Error("Use: load | clean");
  if (process.env.DEMO_MODE !== "true") throw new Error("Only with DEMO_MODE=true.");
  // Another seed writes the same campaigns. Two sets would add up.
  if (await hasOtherData()) {
    throw new Error("These campaigns have other results than the demo numbers. Nothing changed.");
  }
  await cleanDemo();
  if (command === "clean") {
    await cleanBriefs();
    console.log("Demo numbers removed.");
    return;
  }
  await loadDemo();
  console.log("Demo numbers loaded. Missing briefs are queued for the worker.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

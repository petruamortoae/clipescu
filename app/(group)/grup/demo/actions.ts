"use server";

import { cleanDemo, hasOtherData, loadDemo } from "@/worker/demo/generate";
import { requireGroup } from "../_lib/access";

/** P5.3: "Resetează datele demo". Removes the demo numbers and writes them again. */
export async function resetDemo(): Promise<{ error: string | null }> {
  await requireGroup();
  if (process.env.DEMO_MODE !== "true") return { error: "Merge doar în modul demo." };
  try {
    if (await hasOtherData()) {
      return { error: "Campaniile au deja alte cifre decât cele demo. Nu am schimbat nimic." };
    }
    await cleanDemo();
    await loadDemo();
    return { error: null };
  } catch (error) {
    console.error("resetDemo failed:", error);
    return { error: "Resetarea s-a oprit la jumătate. Apasă încă o dată." };
  }
}

"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { finalizeCampaign } from "@/lib/achievements/finalize";
import { rows } from "@/lib/points/activity";
import { dayString } from "@/lib/points/rules";
import { settleDay } from "@/lib/points/settle";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanDemo, hasOtherData, loadDemo } from "@/worker/demo/generate";
import { requireGroup } from "../_lib/access";
import { noStreakEnds, STALE_DEMO } from "./streak";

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
    revalidatePath("/grup/demo");
    return { error: null };
  } catch (error) {
    console.error("resetDemo failed:", error);
    return { error: "Resetarea s-a oprit la jumătate. Apasă încă o dată." };
  }
}

export type MidnightResult = {
  error: string | null;
  /** False when the day was already closed for everybody. */
  changed?: boolean;
  bonuses?: { id: string; name: string; points: number; streak: number; multiplier: number }[];
  /** Why no bonus shows: the seeded streaks end on the day the demo data was loaded. */
  warning?: string;
};

/** Section 27.6: closes today for all clippers, as the worker does at 00:00. */
export async function simulateMidnight(): Promise<MidnightResult> {
  await requireGroup();
  if (process.env.DEMO_MODE !== "true") return { error: "Merge doar în modul demo." };
  try {
    const day = dayString(new Date());
    const { settled, bonuses } = await settleDay(day);
    const ids = bonuses.map(({ clipper_id }) => clipper_id);
    const db = createAdminClient();
    const [people, closed] = await Promise.all([
      db.from("profiles").select("id, display_name").in("id", ids),
      db.from("daily_settlements").select("clipper_id, streak_length, multiplier").eq("day", day).in("clipper_id", ids),
    ]);
    const names = new Map(rows(people).map((row) => [row.id, row.display_name]));
    const streaks = new Map(rows(closed).map((row) => [row.clipper_id, row]));
    return {
      error: null,
      changed: settled > 0,
      // Without it the button looks broken on any day after the load.
      ...(bonuses.length === 0 && await noStreakEnds(day, db).catch(() => false) && { warning: STALE_DEMO }),
      bonuses: bonuses.map(({ clipper_id: id, points }) => ({
        id, points, name: names.get(id) ?? "Clipper",
        streak: streaks.get(id)?.streak_length ?? 0, multiplier: Number(streaks.get(id)?.multiplier ?? 1),
      })).sort((a, b) => b.streak - a.streak || b.points - a.points),
    };
  } catch (error) {
    console.error("simulateMidnight failed:", error);
    return { error: "Ziua nu s-a închis până la capăt. Apasă încă o dată." };
  }
}

export type FinalResult = { error: string | null; final?: Awaited<ReturnType<typeof finalizeCampaign>> };

/** Section 27.4: impact bonus, then the final ranks. */
export async function endCampaign(campaignId: string): Promise<FinalResult> {
  await requireGroup();
  if (process.env.DEMO_MODE !== "true") return { error: "Merge doar în modul demo." };
  const id = z.uuid().safeParse(campaignId);
  if (!id.success) return { error: "Alege o campanie." };
  try {
    const final = await finalizeCampaign(id.data);
    revalidatePath("/grup/demo");
    return { error: null, final };
  } catch (error) {
    console.error("endCampaign failed:", error);
    return { error: "Campania nu s-a încheiat până la capăt. Apasă încă o dată." };
  }
}

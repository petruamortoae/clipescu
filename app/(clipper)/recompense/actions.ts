"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { eventId } from "@/lib/points/events";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireClipper, totalsFor } from "../panou/data";
import { rewardThreshold } from "./title";

export async function claimReward(id: string) {
  const rewardId = z.uuid().safeParse(id);
  if (!rewardId.success) return "Recompensa nu este disponibilă.";
  const { db, viewer } = await requireClipper();
  // The token says who is a QR guest: profiles.is_guest is written by the account itself.
  const { data: session } = await db.auth.getClaims();
  if (!session || session.claims.is_anonymous) return "Creează-ți un cont ca să revendici recompense.";
  const [reward, totals] = await Promise.all([
    db.from("rewards").select("id, min_level, cost_points, stock").eq("id", rewardId.data).maybeSingle(),
    totalsFor(db, viewer.id),
  ]);
  if (reward.error || !reward.data) return "Nu am putut găsi recompensa.";
  const item = reward.data;
  // The same value the page shows. Points are a threshold: a claim does not take them.
  const threshold = rewardThreshold(item.min_level, item.cost_points);
  if (threshold === null || totals.points < threshold) return "Încă nu îndeplinești condițiile.";
  const admin = createAdminClient();
  const reservations = await admin.from("reward_claims").select("id, clipper_id, status")
    .eq("reward_id", item.id);
  if (reservations.error) return "Nu am putut verifica stocul.";
  const active = reservations.data.filter((row) => row.status !== "rejected");
  if (active.some((row) => row.clipper_id === viewer.id)) return "Ai revendicat deja această recompensă.";
  if (active.length >= item.stock) return "Stoc epuizat.";
  // The primary key also guards the last available unit against concurrent claims.
  const taken = new Set(reservations.data.map((row) => row.id));
  let slot = 0;
  const key = () => eventId("reward:" + item.id + ":" + slot);
  while (taken.has(key())) slot++;
  // Service role, after the checks above: a direct insert would skip the level, the points and the stock.
  const { error } = await admin.from("reward_claims").insert({
    id: key(), reward_id: item.id, clipper_id: viewer.id, status: "requested",
  });
  revalidatePath("/recompense");
  if (error) return error.code === "23505" ? "Stocul s-a schimbat. Verifică disponibilitatea." : "Cererea nu a fost salvată.";
  return null;
}

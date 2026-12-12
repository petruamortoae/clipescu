"use server";

import { z } from "zod";
import { ensureDefaultMissions } from "@/lib/missions/defaults";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStaff } from "../../_lib/access";

const text = (max: number, label = "Textul") =>
  z
    .string()
    // A form sends every new line as two characters, the page counts one.
    .overwrite((value) => value.replace(/\r\n/g, "\n").trim())
    .max(max, `${label}: maximum ${max} de caractere.`);
const amount = (label: string, min: number, max: number) =>
  z.coerce
    .number(`${label}: scrie un număr.`)
    .min(min, `${label}: minimum ${min}.`)
    .max(max, `${label}: maximum ${max}.`);

const formSchema = z.object({
  title: text(80).min(3, "Scrie un titlu."),
  artist_name: text(60).min(2, "Scrie numele artistului sau al evenimentului."),
  track_title: text(80).transform((value) => value || null),
  description: text(500, "Descrierea").transform((value) => value || null),
  result_label: z.enum(["ascultari", "bilete", "vizionari trailer"]),
  budget_ron: amount("Buget", 100, 1_000_000),
  rate_per_1k_ron: amount("Plata la 1.000 de vizualizări", 1, 1000),
  min_views_threshold: amount("Prag de vizualizări", 0, 1_000_000).int(),
  daily_submission_cap: amount("Clipuri pe zi", 1, 20).int(),
  campaign_points: amount("Puncte", 0, 10_000).int(),
  requires_approval: z.literal("on").optional().transform(Boolean),
  allows_original: z.literal("on").optional().transform(Boolean),
});

const plain = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Creates a draft campaign of the caller's own company, with the default missions. */
export async function createCampaign(
  form: FormData,
): Promise<{ id: string; error: null } | { id: null; error: string }> {
  const parsed = formSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { id: null, error: parsed.error.issues[0].message };
  const { supabase, profile } = await requireStaff();
  if (!profile.company_id) return { id: null, error: "Contul tău nu are o companie." };

  const name = plain(parsed.data.artist_name);
  const artist_slug = name.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "artist";
  const letters = (name.replace(/[^a-z0-9]/g, "") || "clip").slice(0, 4).toUpperCase();
  // The code goes into the QR link. A taken one gets the next number.
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = `${letters}${Math.floor(10 + Math.random() * 990)}`;
    const { data, error } = await supabase
      .from("campaigns")
      .insert({ ...parsed.data, company_id: profile.company_id, artist_slug, code })
      .select("id")
      .single();
    if (data) {
      // Service role: the campaign was just created by its owner, and a company only reads
      // missions. The launch adds them again if this fails, so the draft is kept.
      const missions = await ensureDefaultMissions(createAdminClient(), data.id);
      if (missions.error) console.error("createCampaign missions failed:", missions.error);
      return { id: data.id, error: null };
    }
    if (error.code !== "23505") break;
  }
  return { id: null, error: "Nu am putut salva campania. Încearcă din nou." };
}

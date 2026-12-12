import { median } from "@/lib/points/rules";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Tables } from "@/types/database";

type Clip = Pick<Tables<"submissions">, "id" | "campaign_id" | "status">;
type Sample = Pick<Tables<"submission_metrics">, "completion_rate" | "skip_rate" | "views" | "shares">;
export type Observation = Pick<Clip, "id" | "campaign_id"> & { submission_metrics: Sample[] };

function rates(sample: Sample | undefined) {
  if (!sample || sample.views <= 0 || sample.completion_rate === null || sample.skip_rate === null) return null;
  return { completion: sample.completion_rate, skips: sample.skip_rate, shares: sample.shares / sample.views };
}

type Rates = NonNullable<ReturnType<typeof rates>>;
export type Insight = { own: Rates; benchmark: Rates; title: string; advice: string; count: number };

function explain(own: Rates, benchmark: Rates) {
  // A lower skip rate is better. Compare percentage point differences in the same direction.
  const signals = [
    { delta: benchmark.skips - own.skips, strong: "Păstrează începutul direct și testează o altă replică în primele trei secunde.",
      weak: "Începe direct cu replica sau gestul care atrage atenția în primele trei secunde." },
    { delta: own.completion - benchmark.completion, strong: "Păstrează ritmul montajului și testează un alt final de aceeași durată.",
      weak: "Scurtează pauzele dintre replici și adu momentul principal mai aproape de început." },
    { delta: own.shares - benchmark.shares, strong: "Mai caută o replică de același fel pe care prietenii ar trimite-o mai departe.",
      weak: "Încearcă o replică sau o reacție care se înțelege și fără restul filmării." },
  ].sort((a, b) => a.delta - b.delta);
  if (signals[1].delta > 0) return { title: "De ce a mers", advice: signals[2].strong };
  if (signals[1].delta < 0) return { title: "De ce nu a mers", advice: signals[0].weak };
  return { title: "Cum se compară clipul tău", advice: signals[0].delta < 0
    ? signals[0].weak : "Testează o introducere diferită și compară din nou rezultatele." };
}

export function compareClips(ownIds: Set<string>, observations: Observation[]) {
  const groups = new Map<string, Map<string, Rates>>();
  for (const clip of observations) {
    const sample = rates(clip.submission_metrics[0]);
    if (!sample) continue;
    const group = groups.get(clip.campaign_id) ?? new Map<string, Rates>();
    group.set(clip.id, sample);
    groups.set(clip.campaign_id, group);
  }

  const result = new Map<string, Insight>();
  for (const group of groups.values()) {
    if (group.size < 5) continue;
    const samples = [...group.values()];
    const benchmark = {
      completion: median(samples.map((s) => s.completion))!,
      skips: median(samples.map((s) => s.skips))!,
      shares: median(samples.map((s) => s.shares))!,
    };
    for (const [id, own] of group) {
      if (ownIds.has(id)) result.set(id, { own, benchmark, count: group.size, ...explain(own, benchmark) });
    }
  }
  return result;
}

// Called only with the signed-in clipper's RLS-filtered posts from dashboardData.
// Other participants' individual metrics never leave the server.
export async function clipInsights(clips: Clip[]) {
  const posted = clips.filter((clip) => clip.status === "posted");
  if (!posted.length) return new Map<string, Insight>();
  const db = createAdminClient();
  const ids = [...new Set(posted.map((s) => s.campaign_id))];
  const observations: Observation[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db.from("submissions")
      .select("id, campaign_id, submission_metrics(views, shares, completion_rate, skip_rate)")
      .in("campaign_id", ids).eq("status", "posted").order("id").range(offset, offset + 499)
      .order("captured_at", { referencedTable: "submission_metrics", ascending: false, nullsFirst: false })
      .order("id", { referencedTable: "submission_metrics" }).limit(1, { referencedTable: "submission_metrics" });
    if (error) return null;
    observations.push(...data);
    if (data.length < 500) break;
  }
  return compareClips(new Set(posted.map((s) => s.id)), observations);
}

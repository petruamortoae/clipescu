// When replacing the worker fixtures, first run this from the checkout with P4:
// npx tsx --env-file=.env.local worker/demo-data.ts clean
// Only BEFORE the first import. Cleaning also removes daily results and briefs.
// After the v1.4 migration: npx tsx supabase/seed-analytics.ts [--dry-run]
import { existsSync } from "node:fs";
import type { Tables, TablesInsert } from "../types/database";
import { createAdminClient } from "../lib/supabase/admin";
import { recomputeStats } from "../lib/points/stats";
import { computeScoreForSubmission } from "../lib/score";
import { buildAnalytics, demoClippers } from "../lib/sim/analytics";
import { personas } from "../lib/sim/personas";

type Batch = ReturnType<typeof buildAnalytics>;
const check = ({ error }: { error: { message: string } | null }) => {
  if (error) throw new Error(error.message);
};

// Only deterministic seed IDs are eligible for upgrades. Keep existing metrics,
// manual corrections, sentiment, timestamps and non-seed comments untouched.
async function seedAudienceAndComments(db: ReturnType<typeof createAdminClient>, batch: Batch) {
  const ids = batch.clips.map((clip) => clip.submission.id);
  const [audiences, comments] = await Promise.all([
    db.from("submission_audience").select("submission_id, cities").in("submission_id", ids),
    db.from("comment_samples").select("*").in("submission_id", ids),
  ]);
  check(audiences);
  check(comments);
  const current = new Map((audiences.data ?? []).map((a) => [a.submission_id, a.cities]));
  const cityPatches = batch.clips.flatMap(({ audience }) => {
    const saved = current.get(audience.submission_id);
    return saved !== undefined && (!Array.isArray(saved) || saved.length < 8)
      ? [{ submission_id: audience.submission_id, cities: audience.cities }] : [];
  });
  const previous: (Tables<"comment_samples"> & { author_handle?: string | null; comment_likes?: number })[] =
    comments.data ?? [];
  const byId = new Map(previous.map((comment) => [comment.id, comment]));
  const authors = batch.samples.flatMap(({ id, submission_id, author_handle, comment_likes }) => {
    const row = byId.get(id);
    if (!row || row.submission_id !== submission_id || (row.author_handle && row.comment_likes != null)) return [];
    return [{ id, submission_id, platform: row.platform, body: row.body,
      author_handle: row.author_handle || author_handle, comment_likes: row.comment_likes || comment_likes }];
  });
  const insertOnce = { ignoreDuplicates: true };
  check(await db.from("submission_audience").upsert(batch.clips.map((c) => c.audience), insertOnce));
  const samples: TablesInsert<"comment_samples">[] = batch.samples;
  check(await db.from("comment_samples").upsert(samples, insertOnce));
  if (cityPatches.length) check(await db.from("submission_audience").upsert(cityPatches));
  if (authors.length) {
    const patches: TablesInsert<"comment_samples">[] = authors;
    check(await db.from("comment_samples").upsert(patches));
  }
}

// Historical achievements predate these live campaigns. Leave campaign_id null.
function history() {
  const sets = [[], ["top_10"], ["top_10", "podium"]];
  return demoClippers.flatMap((clipper_id, i) => [
    ...sets[i % 3], ...(i % 6 >= 3 ? ["streak_7"] : []), ...(i >= 6 ? ["own_angle_3"] : []),
  ].map((achievement_code) => ({ clipper_id, achievement_code })));
}

async function main() {
  if (process.argv.includes("--dry-run")) {
    for (const p of Object.values(personas)) {
      const batch = buildAnalytics(p, p.code, "2026-12-01");
      const counts = new Map<string, number>();
      for (const sample of batch.samples) {
        const key = sample.platform + ":" + sample.author_handle;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      const top = [...counts.values()].sort((a, b) => b - a).slice(0, 10);
      console.log(p.code, batch.clips.length, "clips,", batch.results.length, "result days,",
        batch.clips[0].audience.cities.length, "cities,", batch.samples.length, "comments,",
        counts.size, "fans, top ten wrote", top.reduce((sum, n) => sum + n, 0));
    }
    return;
  }
  const file = [".env.local", "../.env.local"].find((path) => existsSync(path));
  if (file) process.loadEnvFile(file);
  if (process.env.DEMO_MODE !== "true") throw new Error("Analytics seed requires DEMO_MODE=true.");
  const db = createAdminClient();
  // Probe both columns before the first write, including on an empty project.
  const schema = await db.from("comment_samples").select("author_handle, comment_likes").limit(1);
  if (schema.error) throw new Error("Cannot read v1.4 comment columns. Check Petru's migration before importing. " +
    schema.error.message);
  const people = await db.from("profiles").select("id").in("id", demoClippers).eq("role", "clipper");
  check(people);
  if (people.data?.length !== demoClippers.length) throw new Error("Missing S0 demo accounts.");
  const campaigns = await db.from("campaigns").select("id, code, starts_at, artist_slug")
    .in("code", Object.values(personas).map((p) => p.code));
  check(campaigns);
  const batches = Object.entries(personas).map(([slug, p]) => {
    const campaign = campaigns.data?.find((c) => c.code === p.code && c.artist_slug === slug);
    if (!campaign?.starts_at) throw new Error("Missing S0 campaign " + p.code);
    const day = new Date(campaign.starts_at).toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" });
    return { campaign, batch: buildAnalytics(p, campaign.id, day) };
  });
  // Check all three campaigns before the first write. Deterministic IDs allow safe
  // repeats. Petru's P4 fixtures use reserved da7a IDs even when is_simulated is false.
  const campaignIds = batches.map(({ campaign }) => campaign.id);
  const clipIds = new Set(batches.flatMap(({ batch }) => batch.clips.map((clip) => clip.submission.id)));
  const resultIds = new Set(batches.flatMap(({ batch }) => batch.results.map((result) => result.id)));
  const [existingClips, existingResults] = await Promise.all([
    db.from("submissions").select("id, is_simulated").in("campaign_id", campaignIds)
      .in("clipper_id", demoClippers),
    db.from("campaign_results").select("id").in("campaign_id", campaignIds),
  ]);
  check(existingClips);
  check(existingResults);
  if (existingClips.data?.some((row) => /^da7a000[123]-0000-4000-8000-[0-9]{12}$/i.test(row.id) ||
      (row.is_simulated && !clipIds.has(row.id))) ||
    existingResults.data?.some((row) => !resultIds.has(row.id))) {
    throw new Error("Overlapping demo data in NOVA1, RADU1 or ILIN1. No changes made. " +
      "Check the existing seed before importing. The worker clean command also deletes daily results and briefs.");
  }
  const insertOnce = { ignoreDuplicates: true };
  for (const { campaign, batch } of batches) {
    const memberships = demoClippers.map((clipper_id, i) => {
      const pending = !batch.members.includes(clipper_id);
      return {
        campaign_id: campaign.id, clipper_id, status: pending ? "requested" : "accepted",
        note: pending ? [
          "Editez clipuri de la concerte.", "Mi-ar plăcea să montez refrenul.",
          "Public pe YouTube Shorts.", "Aș testa un montaj cu replicile din studio.",
          "Vreau să arăt cum reacționează publicul.",
        ][i - 7] : null,
      };
    });
    check(await db.from("campaign_members").upsert(memberships, insertOnce));
    check(await db.from("submissions").upsert(batch.clips.map((c) => c.submission), insertOnce));
    check(await db.from("submission_metrics").upsert(batch.clips.map((c) => c.metric), insertOnce));
    await seedAudienceAndComments(db, batch);
    check(await db.from("campaign_results").upsert(batch.results, { ...insertOnce, onConflict: "campaign_id,day" }));
    console.log(campaign.code, "analytics ready");
  }
  check(await db.from("clipper_achievements").upsert(history(), insertOnce));
  for (const { campaign, batch } of batches) {
    for (let i = 0; i < batch.clips.length; i += 5) {
      await Promise.all(batch.clips.slice(i, i + 5).map((c) => computeScoreForSubmission(c.submission.id)));
    }
    for (const clipperId of batch.members) await recomputeStats(clipperId, campaign.id);
  }
  console.log("Demo analytics and clipper stats ready.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Analytics seed failed");
  process.exitCode = 1;
});

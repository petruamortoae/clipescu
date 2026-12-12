import "server-only";

import { cache } from "react";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { every } from "@/lib/points/activity";
import { median } from "@/lib/points/rules";
import { workerAlive } from "@/lib/worker-status";
import { compareEntries } from "@/lib/sim/compare";
import { rewardThreshold, rewardTitle } from "../recompense/title";
import { campaignDay, queuedJobs, verdictChecks } from "./[id]/workflow-server";

type Client = Awaited<ReturnType<typeof createClient>>;

export const rowId = z.uuid();

export async function getViewer(db: Client) {
  const { data: session } = await db.auth.getClaims();
  if (!session?.claims.sub) return null;
  const userId = session.claims.sub;
  const { data, error } = await db.from("profiles").select("role, display_name").eq("id", userId).maybeSingle();
  if (error) throw new Error("Nu am putut citi profilul.");
  if (!data) return null;
  return { id: userId, role: data.role, display_name: data.display_name };
}

/** Who is signed in, read once per request: the header and the page both ask. */
export const getSession = cache(async () => {
  const db = await createClient();
  return { db, viewer: await getViewer(db) };
});

export type Viewer = Awaited<ReturnType<typeof getViewer>>;

export function mediaUrl(db: Client, bucket: "covers" | "clips", path: string | null) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const key = path.replace(/^\/+/, "").replace(new RegExp(`^${bucket}/`), "");
  return db.storage.from(bucket).getPublicUrl(key).data.publicUrl;
}

/**
 * The name of a campaign for the title of a shared link, or null when it cannot be shown.
 * Only for metadata: the page does its own checks and answers "not found" itself.
 */
export async function campaignName(db: Client, by: "id" | "code", value: string) {
  const valid = by === "id" ? rowId.safeParse(value).success : /^[A-Za-z0-9_-]{1,64}$/.test(value.trim());
  if (!valid) return null;
  const { data } = await db.from("campaigns").select("title, description")
    .eq(by, by === "id" ? value : value.trim().toUpperCase()).in("status", ["live", "ended"]).maybeSingle();
  return data;
}

/** The live campaigns. With an id: that one, also after its end, when the page shows the final places. */
export async function getCampaigns(db: Client, campaignId?: string) {
  let query = db.from("campaigns")
    .select("id, code, status, company_id, title, artist_name, track_title, description, cover_url, ends_at, rate_per_1k_ron, campaign_points, requires_approval, allows_original, budget_ron, min_views_threshold, max_paid_views_per_clip, daily_submission_cap")
    .in("status", campaignId ? ["live", "ended"] : ["live"]).order("ends_at", { ascending: true, nullsFirst: false }).order("id");
  if (campaignId) query = query.eq("id", campaignId);
  const { data, error } = await query;
  if (error) throw new Error("Nu am putut încărca lista campaniilor.");
  if (!data?.length) return [];

  const ids = data.map((campaign) => campaign.id);
  const companyIds = [...new Set(data.map((campaign) => campaign.company_id))];
  // Public RLS hides other members. Only request a count for confirmed live campaigns.
  const admin = createAdminClient();
  const [companies, rewards, stats, counts] = await Promise.all([
    db.from("companies").select("id, name").in("id", companyIds),
    db.from("rewards").select("id, company_id, title, min_level, cost_points").gt("stock", 0).order("id"),
    db.from("clipper_stats").select("campaign_id, earnings_ron").in("campaign_id", ids),
    Promise.all(ids.map((id) => admin.from("campaign_members")
      .select("campaign_id", { count: "exact", head: true }).eq("campaign_id", id).eq("status", "accepted"))),
  ]);

  if (companies.error || rewards.error || stats.error || counts.some((result) => result.error)) {
    throw new Error("Nu am putut încărca detaliile campaniei.");
  }

  // The top reward is the one that asks for the most points, by the threshold shown on /recompense.
  const byThreshold = rewards.data.map((row) => ({ ...row, threshold: rewardThreshold(row.min_level, row.cost_points) ?? row.cost_points }))
    .sort((a, b) => b.threshold - a.threshold);

  return data.map((campaign, index) => {
    const spent = stats.data.filter((row) => row.campaign_id === campaign.id)
      .reduce((sum, row) => sum + Number(row.earnings_ron), 0);
    const topReward = byThreshold.find((row) => !row.company_id || row.company_id === campaign.company_id);
    const daysLeft = campaign.ends_at
      ? Math.max(0, Math.ceil((Date.parse(campaign.ends_at) - Date.now()) / 86400000))
      : null;

    return {
      ...campaign,
      cover_url: mediaUrl(db, "covers", campaign.cover_url),
      company: companies.data.find((company) => company.id === campaign.company_id)?.name ?? "Organizator",
      memberCount: counts[index].count ?? 0,
      remaining: Math.max(0, campaign.budget_ron - spent),
      reward: topReward ? rewardTitle(topReward.title) : null,
      daysLeft,
    };
  });
}

export type Campaign = Awaited<ReturnType<typeof getCampaigns>>[number];

/** Only the signed-in clipper's decisions for cards visible in this catalog. */
export async function getMyMemberships(db: Client, viewer: Viewer, campaigns: Campaign[]) {
  if (viewer?.role !== "clipper" || !campaigns.length) return {};
  const { data, error } = await db
    .from("campaign_members")
    .select("campaign_id, status")
    .eq("clipper_id", viewer.id)
    .in("campaign_id", campaigns.map(({ id }) => id));
  if (error) throw new Error("Nu am putut verifica înscrierile tale.");
  return Object.fromEntries(data.map(({ campaign_id, status }) => [campaign_id, status]));
}

export async function getCampaignDetails(db: Client, id: string, viewer: Viewer) {
  const clipper = viewer?.role === "clipper" ? viewer : null;
  const [library, standings, membership, submissions, requests] = await Promise.all([
    db.from("library_clips").select("id, title, hook_text, thumbnail_path, path_captioned, path_clean, origin, requested_by")
      .eq("campaign_id", id).eq("status", "approved").order("created_at", { ascending: false }),
    db.from("clipper_stats").select("clipper_id, display_name, level, verified_views, points, approved_clips, superfan_score, final_rank")
      .eq("campaign_id", id),
    clipper && db.from("campaign_members").select("status")
      .eq("campaign_id", id).eq("clipper_id", clipper.id).maybeSingle(),
    clipper && db.from("submissions").select("id, caption, status, platform, created_at, verdict, verdict_reason, appealed, post_url, is_original")
      .eq("campaign_id", id).eq("clipper_id", clipper.id).order("created_at", { ascending: false }),
    clipper && db.from("library_clips").select("id, prompt, status, pick_reason, created_at, start_s")
      .eq("campaign_id", id).eq("requested_by", clipper.id).eq("origin", "prompt")
      .order("created_at", { ascending: false }),
  ]);
  if (library.error || standings.error || membership?.error || submissions?.error || requests?.error) {
    throw new Error("Nu am putut încărca detaliile campaniei.");
  }

  const uploads = submissions?.data ?? [];
  const own = requests?.data ?? [];
  const pending = own.filter((row) => row.status !== "approved" && row.status !== "hidden");
  const [prompts, reviews, unlocked] = await Promise.all([
    queuedJobs("prompt_clip", pending.filter((row) => row.status !== "failed").map((row) => row.id)),
    queuedJobs("review_submission", uploads.filter((row) =>
      row.status === "uploaded" || row.status === "reviewing").map((row) => row.id)),
    standings.data.length ? every((from, to) => db.from("clipper_achievements")
      .select("clipper_id, code:achievement_code, tier").gte("tier", 0)
      .in("clipper_id", standings.data.map((s) => s.clipper_id))
      .order("clipper_id").order("achievement_code").range(from, to)) : [],
  ]);
  // Asked only while something of this clipper waits in the queue. Null (not known) is not a pause.
  const paused = prompts.size + reviews.size > 0 && (await workerAlive(db)) === false;
  const { start, end } = campaignDay();
  const dayStart = Date.parse(start);
  const dayEnd = Date.parse(end);
  const nextCheck = [...prompts.values(), ...reviews.values()].filter((ms) => ms > 0);
  const today = own.filter((row) => {
    const time = Date.parse(row.created_at ?? "");
    return time >= dayStart && time < dayEnd;
  });

  // Same rule as the bonus at the end of the campaign (shared PRD, section 27.4).
  const scored = standings.data.filter((row) => row.approved_clips > 0);
  const own_score = scored.find((row) => row.clipper_id === clipper?.id)?.superfan_score;
  const middle = median(scored.map((row) => row.superfan_score));

  return {
    clipperId: clipper?.id ?? null,
    aboveMedian: own_score !== undefined && middle !== null && own_score > middle,
    // Same counting as nextSlot: a failed request is an attempt, but it does not use up the day.
    promptCount: today.filter((row) => row.status !== "failed").length,
    promptAttempts: today.length,
    dayEnd: end,
    nextCheckMs: nextCheck.length ? Math.min(...nextCheck) : null,
    requests: pending.map((row) => ({
      id: row.id, prompt: row.prompt, status: row.status,
      reason: row.status === "failed" ? row.pick_reason : null,
      delayed: prompts.get(row.id) === 0,
      // Still in the queue while the worker machine is off: said at once, not after a minute.
      paused: paused && prompts.has(row.id),
      // The worker saves the moment it chose, then it starts to cut.
      step: prompts.has(row.id) ? 1 : row.status === "processing" && row.start_s !== null ? 3 : 2,
    })),
    clips: library.data.map((clip) => ({
      id: clip.id,
      own: !!clipper && clip.origin === "prompt" && clip.requested_by === clipper.id,
      title: clip.title,
      hook: clip.hook_text,
      poster: mediaUrl(db, "clips", clip.thumbnail_path),
      preview: mediaUrl(db, "clips", clip.path_captioned || clip.path_clean),
      cleanPreview: mediaUrl(db, "clips", clip.path_clean),
      captioned: Boolean(clip.path_captioned),
      clean: Boolean(clip.path_clean),
    })),
    standings: standings.data.toSorted(compareEntries).map((row) => ({
      ...row, achievements: unlocked.filter((award) => award.clipper_id === row.clipper_id),
    })),
    status: membership?.data?.status ?? null,
    submissions: uploads.map(({ verdict, ...row }) => ({
      ...row,
      checks: row.status === "rejected" || row.status === "human_review" ? verdictChecks(verdict) : [],
      delayed: reviews.get(row.id) === 0,
      paused: paused && reviews.has(row.id),
    })),
  };
}

export type CampaignDetails = Awaited<ReturnType<typeof getCampaignDetails>>;

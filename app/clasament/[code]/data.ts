import "server-only";

import { notFound } from "next/navigation";
import { z } from "zod";
import { compareEntries } from "@/lib/sim/compare";
import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import { every } from "@/lib/points/activity";
import { mediaUrl } from "../../(clipper)/campanii/data";

type Client = Awaited<ReturnType<typeof createClient>>;
const campaignCode = z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9_-]+$/);

export async function publicCampaign(db: Client, raw: string) {
  const input = campaignCode.safeParse(raw);
  if (!input.success) notFound();
  const result = await db.from("campaigns").select("id, code, title, status, requires_approval, allows_original")
    .eq("code", input.data.toUpperCase()).in("status", ["live", "ended"]).maybeSingle();
  if (result.error) throw new Error("Nu am putut încărca această campanie.");
  if (!result.data) notFound();
  return result.data;
}

export type PublicCampaign = Awaited<ReturnType<typeof publicCampaign>>;

export async function standings(db: Client, campaignId: string) {
  return (await every((from, to) => db.from("clipper_stats")
    .select("clipper_id, display_name, level, verified_views, points, superfan_score, final_rank")
    .eq("campaign_id", campaignId).order("clipper_id").range(from, to))).sort(compareEntries);
}

// A long id list does not fit in one request address.
const CHUNK = 100;
function chunks(ids: string[]) {
  return Array.from({ length: Math.ceil(ids.length / CHUNK) }, (_, i) => ids.slice(i * CHUNK, (i + 1) * CHUNK));
}

/** Participants who came through the QR code, newest first. Profiles are private, ids on the board are not. */
export async function guestIds(ids: string[]) {
  const admin = createAdminClient();
  const guests = (await Promise.all(chunks(ids).map((group) => every((from, to) => admin.from("profiles")
    .select("id, created_at").eq("is_guest", true).in("id", group).order("id").range(from, to))))).flat();
  return guests.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "")).map(({ id }) => id);
}

export async function leaderboardAwards(db: Client, ids: string[]) {
  return (await Promise.all(chunks(ids).map((group) => every((from, to) => db.from("clipper_achievements")
    .select("clipper_id, code:achievement_code, tier")
    .gte("tier", 0).in("clipper_id", group).order("clipper_id").order("achievement_code").range(from, to))))).flat();
}

// Only invoked after confirming this campaign is publicly visible. No private
// storage paths, prompts or review notes are sent to the public board.
export async function bestClip(db: Client, campaignId: string) {
  const admin = createAdminClient();
  const result = await admin.from("scores")
    .select("total, submission_id, submissions!inner(clipper_id, campaign_id, status, caption, post_url, storage_path, library_clip_id)")
    .eq("submissions.campaign_id", campaignId).in("submissions.status", ["posted", "approved"])
    .not("total", "is", null).order("total", { ascending: false }).order("submission_id").limit(1).maybeSingle();
  if (result.error) throw new Error("Nu am putut încărca rezultatele clipurilor.");
  const best = result.data;
  if (!best?.submissions) return null;
  const clip = best.submissions;
  let src: string | null = null;
  let poster: string | null = null;
  let preview = false;
  const path = clip.storage_path;
  const folder = campaignId + "/" + clip.clipper_id + "/";
  if (path?.startsWith(folder) && /^[^/\\]+$/.test(path.slice(folder.length)) && !path.includes("..")) {
    const signed = await admin.storage.from("submissions").createSignedUrl(path, 3600);
    src = signed.data?.signedUrl ?? null;
  }
  if (!src && clip.library_clip_id) {
    const { data } = await db.from("library_clips").select("path_captioned, path_clean, thumbnail_path")
      .eq("id", clip.library_clip_id).eq("campaign_id", campaignId).eq("status", "approved").maybeSingle();
    if (data) {
      src = mediaUrl(db, "clips", data.path_captioned || data.path_clean);
      poster = mediaUrl(db, "clips", data.thumbnail_path);
      preview = !!src;
    }
  }
  const link = clip.status === "posted" && clip.post_url && /^https?:\/\//i.test(clip.post_url) ? clip.post_url : null;
  return { id: best.submission_id, score: best.total, clipperId: clip.clipper_id,
    title: clip.caption || "Clipul săptămânii", src, poster, link, preview };
}

export type Winner = Awaited<ReturnType<typeof bestClip>>;
export type Awards = Awaited<ReturnType<typeof leaderboardAwards>>;

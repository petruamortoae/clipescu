import "server-only";

import { notFound } from "next/navigation";
import { collectionFor } from "@/lib/achievements/collection";
import { featuredTrophies } from "@/lib/analytics/clippers";
import { every, rankIn, rows } from "@/lib/points/activity";
import { dayNumber, levelName, levels, streaks } from "@/lib/points/rules";
import { clipTitle } from "@/lib/analytics/labels";
import { isSuspicious } from "@/lib/score/results";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSession, mediaUrl, rowId } from "../campanii/data";
import { requireClipper, totalsFor } from "./data";

const FEED = 10;
const CHUNK = 100;

export type ProfileEvent = { key: string; at: string; title: string; detail: string; trophy?: { code: string; tier: number } };

/**
 * Section 25.3. Everybody can open a profile, so this returns only what may be public: posted
 * clips, totals, places. Money goes to the clipper, the group and, for its own campaigns, the company.
 */
export async function profileData(publicId?: string) {
  const session = publicId === undefined ? await requireClipper() : await getSession();
  const id = publicId ?? session.viewer?.id;
  if (!id || !rowId.safeParse(id).success) notFound();
  const { viewer } = session;
  const admin = createAdminClient();
  const profile = rows(await admin.from("profiles").select("display_name, avatar_url, bio, featured_achievements, is_guest")
    .eq("id", id).eq("role", "clipper")).at(0);
  if (!profile) notFound();

  const [totals, trophies, stats, members, campaigns, clips, best, gains, views, missions, staff] = await Promise.all([
    totalsFor(session.db, id), collectionFor(session.db, id),
    every((from, to) => admin.from("clipper_stats").select("campaign_id, points, verified_views, earnings_ron, final_rank, updated_at")
      .eq("clipper_id", id).order("campaign_id").range(from, to)),
    every((from, to) => admin.from("campaign_members").select("campaign_id").eq("clipper_id", id).eq("status", "accepted")
      .order("campaign_id").range(from, to)),
    every((from, to) => admin.from("campaigns").select("id, code, title, artist_name, artist_slug, company_id, status")
      .in("status", ["live", "ended"]).order("id").range(from, to)),
    every((from, to) => admin.from("submissions").select("campaign_id, status, first_pass, posted_at").eq("clipper_id", id)
      .order("id").range(from, to)),
    admin.from("scores").select(`total, submissions!inner(id, clipper_id, campaign_id, caption, platform, post_url, storage_path, flag_cleared_at,
      library_clips(title, path_captioned, thumbnail_path), submission_metrics(views, likes, comments, shares))`)
      .eq("submissions.clipper_id", id).eq("submissions.status", "posted").not("total", "is", null)
      .order("total", { ascending: false })
      .order("captured_at", { referencedTable: "submissions.submission_metrics", ascending: false, nullsFirst: false })
      .order("id", { referencedTable: "submissions.submission_metrics" })
      .limit(2, { referencedTable: "submissions.submission_metrics" }).limit(8),
    // Without the readings, which have their own function below: a busy clip has thousands.
    every((from, to) => admin.from("point_events").select("campaign_id, kind, points, created_at, day").eq("clipper_id", id)
      .not("kind", "in", "(views,first_pass)").order("id").range(from, to)),
    every((from, to) => admin.rpc("day_points", { p_clippers: [id] }).range(from, to)),
    every((from, to) => admin.from("missions").select("campaign_id, code, title").order("id").range(from, to)),
    viewer?.role === "company" ? admin.from("profiles").select("company_id").eq("id", viewer.id).single() : null,
  ]);

  const shown = new Map(campaigns.map((row) => [row.id, row]));
  const mine = stats.filter((row) => shown.has(row.campaign_id));
  // A long id list does not fit in one request address.
  const mineIds = mine.map((row) => row.campaign_id);
  const board = (await Promise.all(Array.from({ length: Math.ceil(mineIds.length / CHUNK) }, (_, i) =>
    every((from, to) => admin.from("clipper_stats")
      .select("clipper_id, campaign_id, points, verified_views").in("campaign_id", mineIds.slice(i * CHUNK, (i + 1) * CHUNK))
      .order("campaign_id").order("clipper_id").range(from, to))))).flat();
  // The results appear with the first points. A campaign counts from the moment of joining.
  const joinedIds = new Set([...mine, ...members].map((row) => row.campaign_id).filter((one) => shown.has(one)));
  const joined = [...joinedIds].map((campaignId) => {
    const { code, title, artist_name, status } = shown.get(campaignId)!;
    const row = mine.find((one) => one.campaign_id === campaignId);
    return { id: campaignId, code, title, artist: artist_name, ended: status === "ended", points: row?.points ?? 0,
      rank: row ? row.final_rank ?? rankIn(board.filter((one) => one.campaign_id === campaignId), id) : null };
  }).sort((a, b) => (a.rank ?? Infinity) === (b.rank ?? Infinity) ? b.points - a.points : (a.rank ?? Infinity) - (b.rank ?? Infinity));

  // The place among all clippers, by the points of all campaigns.
  const sums = new Map<string, { clipper_id: string; points: number; verified_views: number }>();
  for (const row of await every((from, to) => admin.from("clipper_stats").select("clipper_id, campaign_id, points, verified_views")
    .order("campaign_id").order("clipper_id").range(from, to))) {
    const sum = sums.get(row.clipper_id) ?? { clipper_id: row.clipper_id, points: 0, verified_views: 0 };
    sums.set(row.clipper_id, { ...sum, points: sum.points + row.points, verified_views: sum.verified_views + row.verified_views });
  }

  const own = viewer?.id === id;
  const companyId = staff ? rows(staff).company_id : null;
  const paid = own || viewer?.role === "group_admin" ? stats
    : viewer?.role === "company" ? mine.filter((row) => shown.get(row.campaign_id)?.company_id === companyId) : null;
  const approved = clips.filter(({ status }) => status === "approved" || status === "posted");
  const reviewed = clips.filter(({ first_pass }) => first_pass !== null);

  return {
    id, own, name: profile.display_name, rank: sums.has(id) ? rankIn([...sums.values()], id) : null, avatar: profile.avatar_url, bio: profile.bio, totals, trophies, campaigns: joined,
    // Anybody with the QR code gets a guest account, and a picture from there could reach the big screen.
    canUpload: own && !profile.is_guest,
    chosen: profile.featured_achievements, featured: featuredTrophies(trophies, profile.featured_achievements),
    earnings: paid && { value: paid.reduce((sum, row) => sum + Number(row.earnings_ron), 0), company: viewer?.role === "company" },
    firstPass: reviewed.length ? reviewed.filter(({ first_pass }) => first_pass).length / reviewed.length : null,
    streak: streaks(clips.flatMap((clip) =>
      clip.status === "posted" && clip.posted_at ? [dayNumber(clip.posted_at)] : [])).current,
    artists: new Set(approved.flatMap((clip) => shown.get(clip.campaign_id)?.artist_slug ?? [])).size,
    best: await Promise.all(rows(best)
      .filter(({ submissions: clip }) => shown.has(clip.campaign_id) && !isSuspicious(clip.submission_metrics, clip.flag_cleared_at)).slice(0, 3)
      .map(async ({ total, submissions: clip }) => {
        const library = clip.library_clips;
        // The clipper wrote this path: it must point into their own folder.
        const file = clip.storage_path?.startsWith(`${clip.campaign_id}/${id}/`) && !clip.storage_path.includes("..")
          ? (await admin.storage.from("submissions").createSignedUrl(clip.storage_path, 3600)).data?.signedUrl : null;
        return {
          id: clip.id, score: Number(total), title: clipTitle(clip.caption) || library?.title || shown.get(clip.campaign_id)!.title,
          campaign: shown.get(clip.campaign_id)!.title, platform: clip.platform, views: clip.submission_metrics[0]?.views ?? 0,
          postUrl: clip.post_url && /^https?:\/\//i.test(clip.post_url) ? clip.post_url : null,
          video: file ?? mediaUrl(session.db, "clips", library?.path_captioned ?? null),
          poster: mediaUrl(session.db, "clips", library?.thumbnail_path ?? null),
        };
      })),
    events: timeline(),
  };

  function timeline(): ProfileEvent[] {
    const tiers = trophies.flatMap(({ code, title, dates }) => Object.entries(dates).map(([tier, at]) => (
      { key: code + tier, at, title, detail: "Achievement", trophy: { code, tier: Number(tier) } })));
    const claimed = gains.flatMap((row) => {
      const mission = missions.find((one) => one.campaign_id === row.campaign_id && "mission:" + one.code === row.kind);
      return mission && row.created_at
        ? [{ key: row.campaign_id + row.kind, at: row.created_at, title: mission.title, detail: "Misiune îndeplinită" }] : [];
    });
    const places = joined.filter(({ ended, rank }) => ended && rank !== null).map((campaign) => ({
      key: "rank" + campaign.id, at: mine.find((row) => row.campaign_id === campaign.id)?.updated_at ?? "",
      title: `Locul ${campaign.rank} în ${campaign.title}`, detail: "Campanie încheiată",
    }));
    // The level of each day, from the running total of the points.
    const days = [...gains.map((row) => ({ at: row.created_at ?? "", points: row.points })),
      ...views.map((row) => ({ at: row.last_at ?? "", points: row.points }))].sort((a, b) => a.at.localeCompare(b.at));
    let total = 0;
    let reached = 0;
    const steps = days.flatMap(({ at, points }) => {
      total += points;
      const passed = levels.slice(reached + 1).filter(({ min }) => total >= min);
      reached += passed.length;
      return passed.map(({ name }) => ({ key: "level" + name, at, title: levelName(name), detail: "Nivel nou" }));
    });
    return [...tiers, ...claimed, ...places, ...steps].filter(({ at }) => at)
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, FEED);
  }
}

export type ProfileData = Awaited<ReturnType<typeof profileData>>;

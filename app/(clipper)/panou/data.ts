import "server-only";

import { redirect } from "next/navigation";
import { collectionFor } from "@/lib/achievements/collection";
import { every, rows } from "@/lib/points/activity";
import { dayNumber, dayString, levelProgress, streakMultiplier, streaks } from "@/lib/points/rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { homeForRole } from "@/lib/supabase/roles";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "../campanii/data";

type Client = Awaited<ReturnType<typeof createClient>>;

export async function requireClipper() {
  const { db, viewer } = await getSession();
  if (!viewer) redirect("/login");
  if (viewer.role !== "clipper") redirect(homeForRole(viewer.role));
  return { db, viewer };
}

export async function totalsFor(db: Client, id: string) {
  const records = await every((from, to) => db.from("clipper_stats")
    .select("points, verified_views, earnings_ron, approved_clips, superfan_score")
    .eq("clipper_id", id).order("campaign_id").range(from, to));
  const points = records.reduce((n, r) => n + r.points, 0);
  const approved = records.reduce((n, r) => n + r.approved_clips, 0);
  const score = records.reduce((n, r) => n + r.superfan_score * r.approved_clips, 0);
  return {
    points, approved, level: levelProgress(points), score: approved ? score / approved : 0,
    views: records.reduce((n, r) => n + r.verified_views, 0),
    earnings: records.reduce((n, r) => n + r.earnings_ron, 0),
  };
}

const labels: Record<string, string> = {
  views: "Vizualizări verificate", first_pass: "Clip aprobat din prima",
  campaign_clip: "Pragul campaniei atins", violation: "Regulă încălcată",
  streak_bonus: "Bonus de serie", impact_bonus: "Bonus de impact la finalul campaniei",
};

const FEED = 12;
export async function dashboardData() {
  const { db, viewer } = await requireClipper();
  const id = viewer.id;
  const today = dayString(new Date());
  const [totals, achievements, campaigns, members, missions, progress, clips, events, views, claims, settlements, profile] = await Promise.all([
    totalsFor(db, id), collectionFor(db, id),
    // Lists that grow with the platform, read whole: the API returns at most 1,000 rows at once.
    every((from, to) => db.from("campaigns").select("id, title, status").order("id").range(from, to)),
    every((from, to) => db.from("campaign_members").select("campaign_id").eq("clipper_id", id).eq("status", "accepted")
      .order("campaign_id").range(from, to)),
    every((from, to) => db.from("missions").select("id, code, title, description, campaign_id, target, reward_points")
      .order("id").range(from, to)),
    every((from, to) => db.from("mission_progress").select("mission_id, progress, completed_at").eq("clipper_id", id)
      .order("mission_id").range(from, to)),
    every((from, to) => db.from("submissions").select("id, campaign_id, caption, status, platform, created_at, posted_at")
      .eq("clipper_id", id).order("created_at", { ascending: false }).order("id").range(from, to)),
    db.from("point_events").select("id, campaign_id, kind, created_at, points, day")
      .eq("clipper_id", id).neq("points", 0).neq("kind", "views").order("created_at", { ascending: false }).limit(FEED),
    // Every reading adds a row. The feed shows one line per day and campaign, for the own id only.
    createAdminClient().rpc("day_points", { p_clippers: [id] }).eq("kind", "views").limit(FEED),
    every((from, to) => db.from("point_events").select("kind, campaign_id, created_at").eq("clipper_id", id)
      .like("kind", "mission:%").order("id").range(from, to)),
    db.from("daily_settlements").select("day, streak_length").eq("clipper_id", id)
      .order("day", { ascending: false }).limit(30),
    db.from("profiles").select("avatar_url").eq("id", id),
  ]);
  const titles = new Map(campaigns.map((row) => [row.id, row]));
  const joined = new Set(members.map((row) => row.campaign_id));
  const completed = new Map(progress.map((row) => [row.mission_id, row]));
  const definitions = missions;
  const claimed = new Set(claims.map((event) => event.campaign_id + event.kind));
  // Just claimed: the card stays for a moment, so its reward can open.
  const fresh = new Set(claims.filter((event) => Date.now() - Date.parse(event.created_at ?? "") < 60_000)
    .map((event) => event.campaign_id + event.kind));
  const serie = new Map(rows(settlements).map((row) => [row.day, row.streak_length]));
  const posted = clips.flatMap((clip) =>
    clip.status === "posted" && clip.posted_at ? [dayNumber(clip.posted_at)] : []);
  const days = streaks(posted).current;
  const feed = [
    ...rows(events),
    ...rows(views).map((row) => ({
      id: "views:" + row.day + row.campaign_id, campaign_id: row.campaign_id as string | null, kind: "views",
      created_at: row.last_at as string | null, points: row.points, day: row.day as string | null,
    })),
  ].sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "")).slice(0, FEED);
  return {
    streak: { days, postedToday: posted.includes(dayNumber(new Date())), settled: serie.has(today),
      multiplier: streakMultiplier(days), next: streakMultiplier(days + 1) },
    viewer, avatar: rows(profile).at(0)?.avatar_url ?? null, totals, achievements,
    // A finished mission can still be claimed after its campaign ended.
    missions: definitions.map((m) => ({ ...m, claimed: claimed.has(m.campaign_id + "mission:" + m.code) })).filter((m) =>
      !m.campaign_id || (joined.has(m.campaign_id) && (titles.get(m.campaign_id)?.status === "live" ||
        ((!m.claimed || fresh.has(m.campaign_id + "mission:" + m.code)) && !!completed.get(m.id)?.completed_at)))).map((m) => ({
      ...m, campaign: m.campaign_id ? titles.get(m.campaign_id)?.title : null,
      progress: completed.get(m.id)?.progress ?? 0, complete: !!completed.get(m.id)?.completed_at,
    })),
    clips: clips.map((clip) => ({ ...clip, campaign: titles.get(clip.campaign_id)?.title })),
    events: feed.map((event) => {
      const mission = definitions.find((m) => m.campaign_id === event.campaign_id && "mission:" + m.code === event.kind);
      return { ...event, label: mission ? "Misiune · " + mission.title :
        event.kind === "streak_bonus" && event.day && serie.has(event.day)
          ? "Bonus de serie, ziua " + serie.get(event.day) : labels[event.kind] ?? "Puncte acordate",
        campaign: event.campaign_id ? titles.get(event.campaign_id)?.title : null };
    }),
  };
}

export type Dashboard = Awaited<ReturnType<typeof dashboardData>>;

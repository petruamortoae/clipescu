import "server-only";

import { notFound, redirect } from "next/navigation";
import { lastTierDate } from "@/lib/achievements/tiers";
import { rows } from "@/lib/points/activity";
import { levelProgress } from "@/lib/points/rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { homeForRole } from "@/lib/supabase/roles";
import { createClient } from "@/lib/supabase/server";
import { getViewer, rowId } from "../campanii/data";

type Client = Awaited<ReturnType<typeof createClient>>;

export async function requireClipper() {
  const db = await createClient();
  const viewer = await getViewer(db);
  if (!viewer) redirect("/login");
  if (viewer.role !== "clipper") redirect(homeForRole(viewer.role));
  return { db, viewer };
}

export async function totalsFor(db: Client, id: string) {
  const records = rows(await db.from("clipper_stats").select("points, verified_views, earnings_ron, approved_clips, superfan_score")
    .eq("clipper_id", id));
  const points = records.reduce((n, r) => n + r.points, 0);
  const approved = records.reduce((n, r) => n + r.approved_clips, 0);
  const score = records.reduce((n, r) => n + r.superfan_score * r.approved_clips, 0);
  return {
    points, approved, level: levelProgress(points), score: approved ? score / approved : 0,
    views: records.reduce((n, r) => n + r.verified_views, 0),
    earnings: records.reduce((n, r) => n + r.earnings_ron, 0),
  };
}

async function achievementsFor(db: Client, id: string) {
  const [all, unlocked] = await Promise.all([
    db.from("achievements").select("code, title, indicator, sort").order("sort"),
    db.from("clipper_achievements").select("achievement_code, tier, tier_dates").eq("clipper_id", id).gte("tier", 0),
  ]);
  const codes = new Map(rows(unlocked).map((a) => [a.achievement_code, lastTierDate(a)]));
  return rows(all).map((a) => ({ ...a, unlocked: codes.has(a.code), date: codes.get(a.code) ?? null }));
}

const labels: Record<string, string> = {
  views: "Vizualizări verificate", first_pass: "Clip aprobat din prima", own_angle: "Unghiul tău",
  campaign_clip: "Pragul campaniei atins", violation: "Regulă încălcată", impact_bonus: "Impact peste mediană",
  streak_3: "Serie de 3 zile", streak_7: "Serie de 7 zile",
};

export async function dashboardData() {
  const { db, viewer } = await requireClipper();
  const id = viewer.id;
  const [totals, achievements, campaigns, members, missions, progress, clips, events] = await Promise.all([
    totalsFor(db, id), achievementsFor(db, id),
    db.from("campaigns").select("id, title, status"),
    db.from("campaign_members").select("campaign_id").eq("clipper_id", id).eq("status", "accepted"),
    db.from("missions").select("id, code, title, description, campaign_id, target, reward_points").order("id"),
    db.from("mission_progress").select("mission_id, progress, completed_at").eq("clipper_id", id),
    db.from("submissions").select("id, campaign_id, caption, status, platform, created_at")
      .eq("clipper_id", id).order("created_at", { ascending: false }),
    db.from("point_events").select("id, campaign_id, kind, created_at, points")
      .eq("clipper_id", id).neq("points", 0).order("created_at", { ascending: false }).limit(12),
  ]);
  const titles = new Map(rows(campaigns).map((row) => [row.id, row]));
  const joined = new Set(rows(members).map((row) => row.campaign_id));
  const completed = new Map(rows(progress).map((row) => [row.mission_id, row]));
  const definitions = rows(missions);
  return {
    viewer, totals, achievements,
    missions: definitions.filter((m) => !m.campaign_id ||
      (joined.has(m.campaign_id) && titles.get(m.campaign_id)?.status === "live")).map((m) => ({
      ...m, campaign: m.campaign_id ? titles.get(m.campaign_id)?.title : null,
      progress: completed.get(m.id)?.progress ?? 0, complete: !!completed.get(m.id)?.completed_at,
    })),
    clips: rows(clips).map((clip) => ({ ...clip, campaign: titles.get(clip.campaign_id)?.title })),
    events: rows(events).map((event) => {
      const mission = definitions.find((m) => m.campaign_id === event.campaign_id && "mission:" + m.code === event.kind);
      return { ...event, label: mission ? "Misiune · " + mission.title : labels[event.kind] ?? "Puncte acordate",
        campaign: event.campaign_id ? titles.get(event.campaign_id)?.title : null };
    }),
  };
}

export type Dashboard = Awaited<ReturnType<typeof dashboardData>>;

export async function profileData(publicId?: string) {
  const account = publicId === undefined ? await requireClipper() : null;
  const id = account?.viewer.id ?? publicId;
  if (!id || !rowId.safeParse(id).success) notFound();
  const db = account?.db ?? await createClient();
  // Public profiles expose a display name and published posts only. Never select
  // raw storage paths, review notes, contact details or unpublished captions here.
  const owner = account?.db ?? createAdminClient();
  const identity = await owner.from("profiles").select("display_name").eq("id", id).eq("role", "clipper").maybeSingle();
  if (identity.error) throw new Error("Nu am putut încărca profilul.");
  if (!identity.data) notFound();
  let query = owner.from("submissions").select("id, campaign_id, caption, platform, status, post_url, created_at")
    .eq("clipper_id", id).order("created_at", { ascending: false });
  if (!account) query = query.eq("status", "posted");
  const [totals, achievements, recent, campaigns] = await Promise.all([
    totalsFor(db, id), achievementsFor(db, id), query.limit(6), db.from("campaigns").select("id, title"),
  ]);
  const visible = new Map(rows(campaigns).map((c) => [c.id, c.title]));
  return { id, name: identity.data.display_name, totals, achievements,
    clips: rows(recent).filter((clip) => visible.has(clip.campaign_id))
      .map((clip) => ({ ...clip, campaign: visible.get(clip.campaign_id) })) };
}

import { every, rows } from "@/lib/points/activity";
import { dayNumber, levelProgress, streaks } from "@/lib/points/rules";
import { createAdminClient } from "@/lib/supabase/admin";

const DAY = 86_400_000;
/** Ids go in the address of a request, so not too many at once. */
const CHUNK = 100;

export type ClipperTrophy = { code: string; tier: number };
type CampaignRef = { id: string; title: string; artist: string };
export type Clipper = {
  id: string;
  name: string;
  avatar: string | null;
  level: string;
  levelPercent: number;
  points: number;
  /** Average of all scored clips. Null without any. */
  score: number | null;
  views: number;
  clips: number;
  /** Share of clips approved on the first try. */
  firstPass: number | null;
  /** Lei earned in the given campaigns. A company must not see what others pay. */
  earnings: number;
  streak: number;
  /** The last clip sent or posted. */
  lastActive: string | null;
  activeThisWeek: boolean;
  trophies: ClipperTrophy[];
  /** Tiers reached in the last 7 days. */
  newTiers: number;
  /** Chosen by the clipper, or the best ones. At most three. */
  featured: ClipperTrophy[];
  /** The given campaigns that the clipper is in. */
  campaigns: CampaignRef[];
};
export type ClippersOverview = { clippers: Clipper[]; campaigns: CampaignRef[] };

/**
 * Section 25.2. `companyId` null means the whole group. Reputation covers all campaigns, which
 * a company cannot read, so this uses the service role: check the caller first.
 */
export async function getClippersOverview(companyId: string | null): Promise<ClippersOverview> {
  const db = createAdminClient();
  const campaigns = (await every((from, to) => {
    const query = db.from("campaigns").select("id, title, artist_name").neq("status", "draft")
      .order("created_at").order("id").range(from, to);
    return companyId ? query.eq("company_id", companyId) : query;
  })).map(({ id, title, artist_name }) => ({ id, title, artist: artist_name }));
  const ids = companyId === null
    ? (await every((from, to) => db.from("profiles").select("id").eq("role", "clipper").order("id").range(from, to)))
      .map(({ id }) => id)
    : (await every((from, to) => db.from("campaign_members").select("clipper_id, campaign_id")
      .in("campaign_id", campaigns.map(({ id }) => id)).in("status", ["requested", "accepted"])
      .order("campaign_id").order("clipper_id").range(from, to))).map(({ clipper_id }) => clipper_id);
  return { campaigns, clippers: await clippersByIds([...new Set(ids)], campaigns) };
}

/** The same numbers for some clippers. Pass ids and campaigns that the caller may see. */
export async function clippersByIds(ids: string[], campaigns: CampaignRef[]): Promise<Clipper[]> {
  const groups = Array.from({ length: Math.ceil(ids.length / CHUNK) }, (_, i) => ids.slice(i * CHUNK, (i + 1) * CHUNK));
  return (await Promise.all(groups.map((group) => load(group, campaigns)))).flat()
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "ro"));
}

async function load(ids: string[], campaigns: CampaignRef[]): Promise<Clipper[]> {
  const db = createAdminClient();
  const [profiles, stats, held, clips, members] = await Promise.all([
    db.from("profiles").select("id, display_name, avatar_url, featured_achievements").in("id", ids),
    every((from, to) => db.from("clipper_stats")
      .select("clipper_id, campaign_id, points, verified_views, approved_clips, earnings_ron, superfan_score")
      .in("clipper_id", ids).order("clipper_id").order("campaign_id").range(from, to)),
    every((from, to) => db.from("clipper_achievements").select("clipper_id, achievement_code, tier, tier_dates")
      .gte("tier", 0).in("clipper_id", ids).order("clipper_id").order("achievement_code").range(from, to)),
    every((from, to) => db.from("submissions").select("id, clipper_id, status, first_pass, created_at, posted_at")
      .in("clipper_id", ids).order("id").range(from, to)),
    every((from, to) => db.from("campaign_members").select("clipper_id, campaign_id").in("clipper_id", ids)
      .in("status", ["requested", "accepted"]).order("clipper_id").order("campaign_id").range(from, to)),
  ]);
  const weekAgo = Date.now() - 7 * DAY;
  const shown = new Set(campaigns.map(({ id }) => id));

  return rows(profiles).map(({ id, display_name, avatar_url, featured_achievements }) => {
    const records = stats.filter((row) => row.clipper_id === id);
    const sum = (value: (row: (typeof records)[number]) => number) => records.reduce((all, row) => all + value(row), 0);
    const points = sum((row) => row.points);
    const approved = sum((row) => row.approved_clips);
    const own = clips.filter((clip) => clip.clipper_id === id);
    const reviewed = own.filter(({ first_pass }) => first_pass !== null);
    const lastActive = own.flatMap((clip) => [clip.created_at, clip.posted_at]).filter((at) => at !== null)
      .reduce<string | null>((last, at) => (last === null || Date.parse(at) > Date.parse(last) ? at : last), null);
    const unlocked = held.filter((row) => row.clipper_id === id).sort((a, b) => b.tier - a.tier);
    const trophies = unlocked.map(({ achievement_code: code, tier }) => ({ code, tier }));
    const level = levelProgress(points);
    const joined = new Set(members.filter((row) => row.clipper_id === id).map((row) => row.campaign_id));
    return {
      id, name: display_name, avatar: avatar_url, level: level.level, levelPercent: level.percent, points,
      score: approved ? sum((row) => row.superfan_score * row.approved_clips) / approved : null,
      views: sum((row) => row.verified_views), clips: approved,
      firstPass: reviewed.length ? reviewed.filter(({ first_pass }) => first_pass).length / reviewed.length : null,
      earnings: sum((row) => (shown.has(row.campaign_id) ? Number(row.earnings_ron) : 0)),
      streak: streaks(own.flatMap((clip) =>
        clip.status === "posted" && clip.posted_at ? [dayNumber(clip.posted_at)] : [])).current,
      lastActive, activeThisWeek: lastActive !== null && Date.parse(lastActive) >= weekAgo,
      trophies,
      newTiers: unlocked.flatMap((row) => Object.values((row.tier_dates ?? {}) as Record<string, string>))
        .filter((at) => Date.parse(at) >= weekAgo).length,
      featured: featuredTrophies(trophies, featured_achievements),
      campaigns: campaigns.filter((campaign) => joined.has(campaign.id)),
    };
  });
}

/** The trophies a clipper chose. Without a choice: the three highest. */
export function featuredTrophies<T extends ClipperTrophy>(trophies: T[], chosen: string[]): T[] {
  const held = trophies.filter(({ tier }) => tier >= 0);
  const picked = chosen.flatMap((code) => held.find((one) => one.code === code) ?? []);
  return (picked.length ? picked : held.toSorted((a, b) => b.tier - a.tier)).slice(0, 3);
}

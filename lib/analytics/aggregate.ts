// P4.4: everything the analytics pages show, from one load per artist or campaign.
// The database returns the newest metrics per clip; the grouping runs on the server.
import type { SupabaseClient } from "@supabase/supabase-js";
import { campaignSpend, paidShare } from "@/lib/points/budget";
import { campaignLift, earnings, isSuspicious } from "@/lib/score/results";
import type { Database, Enums, Json } from "@/types/database";
import { cityName } from "./cities";
import { clipTitle, countOf, HOOKS, HOUR_BLOCKS, LENGTHS, MOMENTS, percent, PLATFORMS } from "./labels";

type Client = SupabaseClient<Database>;

/** Smaller groups show "Date insuficiente" (section 22.5). */
export const MIN_GROUP = 5;

/** Insights can come as 0.62 or as 62. */
const fraction = (value: number | null | undefined) => {
  if (value === null || value === undefined) return null;
  return Number(value) > 1 ? Number(value) / 100 : Number(value);
};

function lengthBucket(seconds: number | null): string | null {
  if (seconds === null) return null;
  const whole = Math.round(Number(seconds));
  return LENGTHS.find((bucket) => whole <= Number(bucket.split("-")[1])) ?? null;
}

function hourBlock(hour: number | null): string | null {
  if (hour === null) return null;
  if (hour >= 22 || hour < 2) return "22-02";
  if (hour >= 18) return "18-22";
  if (hour >= 12) return "12-18";
  return hour >= 6 ? "06-12" : null;
}

/** Most rows the Data API returns at once. */
const PAGE = 1000;
/** Ids sent in one request: a longer list does not fit in the address. */
const CHUNK = 100;

/** All rows of a query, page by page. The query needs a unique order. */
async function allRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
) {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    all.push(...(data ?? []));
    if (!data || data.length < PAGE) return all;
  }
}

/** Campaigns with their approved and posted clips, newest metrics included. */
async function loadCampaigns(
  supabase: Client,
  filter: { id?: string; slug?: string; companyId?: string | null },
) {
  const campaigns = await allRows((from, to) => {
    let query = supabase
      .from("campaigns")
      .select(
        `id, company_id, code, title, artist_name, artist_slug, status, result_label, budget_ron,
         rate_per_1k_ron, min_views_threshold, max_paid_views_per_clip,
         campaign_results(day, value, is_baseline)`,
      )
      .order("created_at")
      .order("code")
      .range(from, to);
    if (filter.id) query = query.eq("id", filter.id);
    if (filter.slug) query = query.eq("artist_slug", filter.slug);
    // Live campaigns are public to read, so RLS alone would mix the companies.
    if (filter.companyId) query = query.eq("company_id", filter.companyId);
    return query;
  });
  if (campaigns.length === 0) return [];

  const ids = campaigns.map(({ id }) => id);
  const groups = Array.from({ length: Math.ceil(ids.length / CHUNK) }, (_, i) => ids.slice(i * CHUNK, (i + 1) * CHUNK));
  // A campaign can pass 1,000 clips, and the totals below need every one of them.
  const rows = (await Promise.all(groups.map((group) => allRows((from, to) => supabase
    .from("submissions")
    .select(
      `id, campaign_id, clipper_id, caption, platform, first_pass, moment_type, hook_type, length_s,
       posted_hour, flag_cleared_at, guest_post, library_clips(title, thumbnail_path),
       submission_metrics(views, likes, comments, shares, saves, avg_watch_s, completion_rate,
         skip_rate, sends, profile_visits, follows, sound_clicks),
       submission_audience(age, gender, cities, traffic), scores(total)`,
    )
    .in("campaign_id", group)
    .in("status", ["approved", "posted"])
    .order("created_at")
    .order("id")
    .order("captured_at", { referencedTable: "submission_metrics", ascending: false })
    .limit(2, { referencedTable: "submission_metrics" })
    .range(from, to))))).flat();
  // The ledger of what the clippers hold, already under the budget. The same sums the clippers see.
  const ledger = (await Promise.all(groups.map((group) => allRows((from, to) => supabase
    .from("clipper_stats")
    .select("clipper_id, campaign_id, earnings_ron")
    .in("campaign_id", group)
    .order("clipper_id")
    .order("campaign_id")
    .range(from, to))))).flat();

  return campaigns.map((campaign) => {
    const own = rows
      .filter((row) => row.campaign_id === campaign.id)
      .map((row) => ({ row, suspicious: isSuspicious(row.submission_metrics, row.flag_cleared_at) }));
    const verifiedViews = own
      .filter(({ suspicious }) => !suspicious)
      .reduce((total, { row }) => total + (row.submission_metrics[0]?.views ?? 0), 0);
    const lift = campaignLift(campaign.campaign_results);
    const held = new Map(ledger.filter((row) => row.campaign_id === campaign.id)
      .map((row) => [row.clipper_id, Number(row.earnings_ron)]));
    // By the pay rules alone, before the budget.
    const raw = new Map<string, number>();
    for (const { row, suspicious } of own) {
      const paid = suspicious || row.guest_post ? 0 : earnings(row.submission_metrics[0]?.views ?? 0, campaign);
      raw.set(row.clipper_id, (raw.get(row.clipper_id) ?? 0) + paid);
    }

    const clips = own.map(({ row, suspicious }) => {
      const last = row.submission_metrics[0];
      const views = last?.views ?? 0;
      return {
        id: row.id,
        clipperId: row.clipper_id,
        title:
          clipTitle(row.caption) ||
          row.library_clips?.title ||
          "Clip fără titlu",
        platform: row.platform as string,
        moment: row.moment_type,
        hook: row.hook_type,
        seconds: row.length_s === null ? null : Number(row.length_s),
        length: lengthBucket(row.length_s),
        hours: hourBlock(row.posted_hour),
        firstPass: row.first_pass,
        views,
        likes: last?.likes ?? 0,
        comments: last?.comments ?? 0,
        shares: last?.shares ?? 0,
        saves: last?.saves ?? 0,
        sends: last?.sends ?? 0,
        follows: last?.follows ?? 0,
        soundClicks: last?.sound_clicks ?? 0,
        avgWatch: last && last.avg_watch_s !== null ? Number(last.avg_watch_s) : null,
        completion: fraction(last?.completion_rate),
        skip: fraction(last?.skip_rate),
        audience: row.submission_audience,
        score: row.scores && row.scores.total !== null ? Number(row.scores.total) : null,
        suspicious,
        // The clips of one clipper add up to what the ledger holds for that clipper, and no clip
        // shows more than it earned: lei held for a flagged clip are not spread over the others.
        // A QR guest post plays for points only.
        earned: suspicious || row.guest_post ? 0
          : earnings(views, campaign) * paidShare(held.get(row.clipper_id) ?? 0, raw.get(row.clipper_id) ?? 0),
        /** Null while the campaign has no results to share out. */
        estimated:
          lift && verifiedViews
            ? suspicious ? 0 : (Math.max(0, lift.value) * views) / verifiedViews
            : null,
      };
    });
    const spend = campaignSpend(Number(campaign.budget_ron), held.values());
    return { ...campaign, lift, clips, spend, verifiedViews };
  });
}

export type CampaignData = Awaited<ReturnType<typeof loadCampaigns>>[number];
export type ClipStats = CampaignData["clips"][number];

export const getCampaigns = (supabase: Client, companyId: string | null) =>
  loadCampaigns(supabase, { companyId });

export async function getCampaignAnalytics(
  supabase: Client,
  id: string,
): Promise<CampaignData | null> {
  return (await loadCampaigns(supabase, { id }))[0] ?? null;
}

type Countable =
  | "views" | "likes" | "comments" | "shares" | "saves" | "sends" | "follows" | "soundClicks";
const sum = (clips: ClipStats[], key: Countable) =>
  clips.reduce((total, clip) => total + clip[key], 0);

const isKnown = (value: number | null): value is number => value !== null;

function mean(values: (number | null)[]): number | null {
  const known = values.filter(isKnown);
  return known.length ? known.reduce((total, value) => total + value, 0) / known.length : null;
}

export function median(values: (number | null)[]): number | null {
  const known = values.filter(isKnown).sort((a, b) => a - b);
  if (known.length === 0) return null;
  const middle = Math.floor(known.length / 2);
  return known.length % 2 ? known[middle] : (known[middle - 1] + known[middle]) / 2;
}

const interactions = (clips: ClipStats[]) =>
  sum(clips, "likes") + sum(clips, "comments") + sum(clips, "shares") + sum(clips, "saves");

function ratesOf(clips: ClipStats[]) {
  const views = sum(clips, "views");
  const perView = (value: number) => (views ? value / views : null);
  return {
    completion: mean(clips.map((clip) => clip.completion)),
    skip: mean(clips.map((clip) => clip.skip)),
    shareRate: perView(sum(clips, "shares")),
    sendRate: perView(sum(clips, "sends")),
    engagement: perView(interactions(clips)),
    followsPer1000: perView(sum(clips, "follows") * 1000),
    /** The usual clip: one clip that takes off live must not turn its whole group into the best. */
    estimated: median(clips.map((clip) => clip.estimated)),
  };
}
export type Rates = ReturnType<typeof ratesOf>;

export type Group = {
  key: string;
  label: string;
  clips: number;
  /** Null when the group is too small to say anything. */
  rates: Rates | null;
};

function groupBy(
  clips: ClipStats[],
  options: readonly (readonly [key: string, label: string])[],
  keyOf: (clip: ClipStats) => string | null,
): Group[] {
  return options.map(([key, label]) => {
    // A clip without views yet says nothing, so it does not count towards the minimum.
    const own = clips.filter((clip) => clip.views > 0 && keyOf(clip) === key);
    return { key, label, clips: own.length, rates: own.length >= MIN_GROUP ? ratesOf(own) : null };
  });
}

export type Share = { key: string; share: number };

/** Average split over the clips, weighted by views. Biggest first, or in the given order. */
function split(
  clips: ClipStats[],
  part: "age" | "gender" | "traffic",
  order?: string[],
): Share[] {
  const totals = new Map<string, number>();
  let weight = 0;
  for (const { audience, views } of clips) {
    const value: Json | undefined = audience?.[part];
    if (!value || typeof value !== "object") continue;
    weight += views;
    for (const [key, share] of Object.entries(value as Record<string, number>)) {
      totals.set(key, (totals.get(key) ?? 0) + share * views);
    }
  }
  const list = [...totals].map(([key, total]) => ({ key, share: weight ? total / weight : 0 }));
  return list.sort((a, b) =>
    order ? order.indexOf(a.key) - order.indexOf(b.key) : b.share - a.share,
  );
}

const MAX_CITIES = 8;

export type CityAudience = {
  rank: number;
  city: string;
  /** Estimated viewers: views of each clip times the city's share of its audience. */
  viewers: number;
  share: number;
};

/** P4.13: where the audience is, biggest city first (section 24.4). */
export function getArtistCities(clips: ClipStats[]): CityAudience[] {
  const viewers = new Map<string, number>();
  let total = 0;
  for (const { audience, views } of clips) {
    if (!Array.isArray(audience?.cities)) continue;
    total += views;
    for (const { name, share } of audience.cities as { name: string; share: number }[]) {
      const city = cityName(name);
      viewers.set(city, (viewers.get(city) ?? 0) + views * share);
    }
  }
  return [...viewers]
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_CITIES)
    .map(([city, value], index) => ({
      rank: index + 1,
      city,
      viewers: Math.round(value),
      share: value / total,
    }));
}

/** The middle clip of a list, metric by metric. With one clip: that clip. */
export function usualClip(clips: ClipStats[]) {
  const perView = (key: Countable) =>
    median(clips.map((clip) => (clip.views ? clip[key] / clip.views : null)));
  return {
    views: median(clips.map((clip) => clip.views)),
    completion: median(clips.map((clip) => clip.completion)),
    skip: median(clips.map((clip) => clip.skip)),
    avgWatch: median(clips.map((clip) => clip.avgWatch)),
    engagement: median(
      clips.map((clip) => (clip.views ? interactions([clip]) / clip.views : null)),
    ),
    share: perView("shares"),
    save: perView("saves"),
    send: perView("sends"),
    follow: perView("follows"),
    sound: perView("soundClicks"),
    estimated: median(clips.map((clip) => clip.estimated)),
    score: median(clips.map((clip) => clip.score)),
  };
}
export type Usual = ReturnType<typeof usualClip>;

/** Why a clip is at the top or at the bottom: where it differs most from the usual clip. */
function explain(clip: ClipStats, usual: Usual, good: boolean): string {
  const own = usualClip([clip]);
  const ahead = (key: "skip" | "completion" | "share") => {
    const value = own[key];
    const normal = usual[key];
    if (value === null || !normal) return 0;
    const better = (value / normal - 1) * (key === "skip" ? -1 : 1);
    return good ? better : -better;
  };
  const skip = percent(own.skip ?? 0);
  const completion = percent(own.completion ?? 0);
  const share = percent(own.share ?? 0, 1);
  const [best] = [
    {
      weight: ahead("skip"),
      text: good
        ? `Deschidere bună: doar ${skip} au plecat în 3 secunde.`
        : `Deschidere slabă: ${skip} au plecat în 3 secunde.`,
    },
    {
      weight: ahead("completion"),
      text: good
        ? `Ține atenția: oamenii văd în medie ${completion} din el.`
        : `Pierde atenția: oamenii văd în medie doar ${completion} din el.`,
    },
    {
      weight: ahead("share"),
      text: good
        ? `Se dă mai departe: ${share} îl distribuie.`
        : `Nu se dă mai departe: doar ${share} îl distribuie.`,
    },
  ].sort((a, b) => b.weight - a.weight);
  if (best.weight > 0.05) return best.text;
  return good ? `A ajuns la ${countOf(clip.views, "vizualizări")}.` : "Mai puține vizualizări decât restul.";
}

function summarize(slug: string, campaigns: CampaignData[]) {
  // One campaign can count streams and another one tickets. Only one kind can be added up.
  const label = (campaigns.find((campaign) => campaign.lift) ?? campaigns[0]).result_label;
  const measured = campaigns.filter((campaign) => campaign.lift && campaign.result_label === label);
  const all = campaigns.flatMap((campaign) =>
    campaign.result_label === label
      ? campaign.clips
      : campaign.clips.map((clip) => ({ ...clip, estimated: null })),
  );
  // Views that look bought would teach the wrong lesson.
  const clips = all.filter((clip) => !clip.suspicious);
  const lifts = measured.flatMap(({ lift, campaign_results: days }) =>
    lift ? [{ ...lift, days: days.filter((day) => !day.is_baseline).length }] : [],
  );
  const lift = lifts.reduce((total, { value }) => total + value, 0);
  const expected = lifts.reduce((total, { baseline, days }) => total + baseline * days, 0);
  const spend = campaigns.reduce((total, campaign) => total + campaign.spend, 0);

  const cities = getArtistCities(clips);
  const usual = usualClip(clips);
  const ranked = clips
    .filter((clip) => clip.score !== null && clip.views > 0)
    .sort((a, b) => b.score! - a.score!);
  const row = (good: boolean) => (clip: ClipStats) => ({
    id: clip.id,
    title: clip.title,
    platform: clip.platform,
    views: clip.views,
    score: clip.score!,
    reason: explain(clip, usual, good),
  });

  return {
    slug,
    name: campaigns[0].artist_name,
    companyId: campaigns[0].company_id,
    resultLabel: label,
    campaigns: campaigns.map(({ id, title, code, status }) => ({ id, title, code, status })),
    clips: clips.length,
    suspicious: all.length - clips.length,
    views: sum(clips, "views"),
    spend,
    lift: lifts.length ? { value: lift, percent: expected ? lift / expected : 0 } : null,
    costPerResult:
      lift > 0 ? measured.reduce((total, campaign) => total + campaign.spend, 0) / lift : null,
    rates: ratesOf(clips),
    moments: groupBy(clips, Object.entries(MOMENTS), (clip) => clip.moment),
    // Best opening first, groups without enough clips last.
    hooks: groupBy(clips, Object.entries(HOOKS), (clip) => clip.hook).sort(
      (a, b) => (a.rates?.skip ?? 9) - (b.rates?.skip ?? 9),
    ),
    lengths: groupBy(clips, LENGTHS.map((key) => [key, `${key} s`] as const), (clip) => clip.length),
    platforms: groupBy(clips, Object.entries(PLATFORMS), (clip) => clip.platform),
    hours: groupBy(clips, HOUR_BLOCKS.map((key) => [key, key] as const), (clip) => clip.hours),
    /** Platform by hour block. */
    schedule: Object.keys(PLATFORMS).map((platform) =>
      groupBy(
        clips.filter((clip) => clip.platform === platform),
        HOUR_BLOCKS.map((key) => [key, key] as const),
        (clip) => clip.hours,
      ),
    ),
    audience: {
      age: split(clips, "age", ["13-17", "18-24", "25-34", "35+"]),
      gender: split(clips, "gender"),
      cities: cities.slice(0, 5).map(({ city, share }) => ({ key: city, share })),
      traffic: split(clips, "traffic"),
    },
    cities,
    funnel: {
      views: sum(clips, "views"),
      interactions: interactions(clips),
      soundClicks: sum(clips, "soundClicks"),
      follows: sum(clips, "follows"),
      results: lifts.length ? Math.max(0, lift) : null,
      /** Views of the campaigns behind these results. */
      resultViews: measured.reduce((total, campaign) => total + campaign.verifiedViews, 0),
    },
    top: ranked.slice(0, 5).map(row(true)),
    bottom: ranked.slice(5).slice(-5).reverse().map(row(false)),
  };
}
export type ArtistAnalytics = ReturnType<typeof summarize>;

/** One artist of a company. `null` as company only for callers that may see all of them. */
export async function getArtistAnalytics(
  supabase: Client,
  slug: string,
  companyId: string | null,
): Promise<ArtistAnalytics | null> {
  const campaigns = await loadCampaigns(supabase, { slug, companyId });
  return campaigns.length ? summarize(slug, campaigns) : null;
}

/** All artists of a company that have clips or results, in the order of their first campaign. */
export async function getArtists(
  supabase: Client,
  companyId: string | null,
): Promise<ArtistAnalytics[]> {
  const campaigns = await loadCampaigns(supabase, { companyId });
  return [...new Set(campaigns.map(({ artist_slug }) => artist_slug))]
    .map((slug) => summarize(slug, campaigns.filter(({ artist_slug }) => artist_slug === slug)))
    .filter((artist) => artist.clips > 0 || artist.lift);
}

const MIN_COMMENTS = 3;
const MAX_FANS = 10;
export type Fan = {
  rank: number;
  platform: Enums<"platform_t">;
  handle: string;
  comments: number;
  /** Different clips they commented on. */
  clips: number;
  /** Share of their comments that are positive. */
  positive: number;
  /** Comments that quote lyrics or name the artist. */
  quotes: number;
  likes: number;
  lastAt: string | null;
  score: number;
};

/** P4.14: the most engaged commenters of an artist (section 24.5). */
export async function getTopFans(
  supabase: Client,
  slug: string,
  companyId: string | null,
): Promise<Fan[]> {
  const fans = new Map<string, Omit<Fan, "rank" | "clips" | "score"> & { clipIds: Set<string> }>();
  for (let from = 0; ; from += PAGE) {
    let query = supabase
      .from("comment_samples")
      .select(
        `submission_id, platform, author_handle, comment_likes, sentiment, mentions_artist,
         quotes_lyrics, created_at, submissions!inner(campaigns!inner(artist_slug, company_id))`,
      )
      .eq("submissions.campaigns.artist_slug", slug)
      .not("author_handle", "is", null)
      .order("id")
      .range(from, from + PAGE - 1);
    if (companyId) query = query.eq("submissions.campaigns.company_id", companyId);
    const { data, error } = await query;
    if (error) throw new Error(error.message);

    for (const row of data) {
      const handle = row.author_handle!;
      const key = `${row.platform} ${handle}`;
      const fan = fans.get(key) ?? {
        platform: row.platform,
        handle,
        comments: 0,
        positive: 0,
        quotes: 0,
        likes: 0,
        lastAt: null,
        clipIds: new Set<string>(),
      };
      fan.comments += 1;
      if (row.sentiment === "positive") fan.positive += 1;
      if (row.quotes_lyrics || row.mentions_artist) fan.quotes += 1;
      fan.likes += row.comment_likes;
      fan.clipIds.add(row.submission_id);
      if (row.created_at && (!fan.lastAt || row.created_at > fan.lastAt)) fan.lastAt = row.created_at;
      fans.set(key, fan);
    }
    if (data.length < PAGE) break;
  }

  return [...fans.values()]
    .filter(({ comments }) => comments >= MIN_COMMENTS)
    .map(({ clipIds, ...fan }) => {
      const positive = fan.positive / fan.comments;
      return {
        ...fan,
        positive,
        clips: clipIds.size,
        score: (fan.comments + 2 * fan.quotes + clipIds.size) * (0.5 + positive),
      };
    })
    .sort((a, b) => b.score - a.score || b.likes - a.likes || a.handle.localeCompare(b.handle))
    .slice(0, MAX_FANS)
    .map((fan, index) => ({ rank: index + 1, ...fan }));
}

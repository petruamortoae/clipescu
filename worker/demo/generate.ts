// Fictional numbers for the three artists of Label Demo, after the personas in shared PRD
// section 22.6: clips, results, comments, and the clippers behind them. For the analytics
// until supabase/seed-analytics.ts (Alex) exists. Its submissions have ids that start with
// "da7a", so they can be removed completely. Used by ../demo-data.ts and by /grup/demo.
import { recomputeBatch } from "@/lib/points/batch";
import { eventId, missionEventId } from "@/lib/points/events";
import { computePoints, dayString } from "@/lib/points/rules";
import { settleDays } from "@/lib/points/settle";
import { isSuspicious } from "@/lib/score/results";
import { computeScoresForCampaign } from "@/lib/score";
import type { Enums } from "@/types/database";
import { db, must, write } from "../db";

type Persona = {
  campaign: string;
  code: string;
  /** Clips of each demo clipper, 80 together. */
  clippers: number[];
  /** Clippers who just started: their clips are the least seen ones. */
  beginners?: number[];
  /** Best first. The last one gets too few clips, on purpose. */
  moments: string[];
  hooks: string[];
  lengths: [from: number, to: number][];
  platforms: Enums<"platform_t">[];
  hours: [from: number, to: number][];
  completion: [best: number, worst: number];
  skip: [best: number, worst: number];
  shareRate: number;
  sendRate: number;
  followsPer1000: number;
  lift: number;
  /** Views of the weakest clip. */
  reach: number;
  baseline: number;
  age: Record<string, number>;
  women: number;
  /** Share of the audience, section 24.6. The rest is in other cities. */
  cities: Record<string, number>;
  captions: string[];
  comments: string[];
};

const PERSONAS: Persona[] = [
  {
    campaign: "40000000-0000-4000-8000-000000000001",
    code: "1",
    // Five leaders and seven beginners under the 3,000 view threshold. A guest who scans
    // the QR code has one clip, so they can pass a beginner, but never a leader.
    clippers: [19, 14, 13, 1, 12, 1, 1, 14, 1, 1, 2, 1],
    beginners: [3, 5, 6, 8, 9, 10, 11],
    moments: ["funny", "behind_scenes", "performance", "quote", "story", "emotional"],
    hooks: ["reaction", "cold_open", "text_teaser", "bold_claim", "question"],
    lengths: [[15, 20], [21, 30], [31, 45], [46, 60]],
    platforms: ["tiktok", "instagram", "youtube"],
    hours: [[18, 21], [12, 17], [22, 25], [6, 11]],
    completion: [0.62, 0.24],
    skip: [0.28, 0.58],
    shareRate: 0.024,
    sendRate: 0.009,
    followsPer1000: 4,
    lift: 0.38,
    reach: 760,
    baseline: 42_000,
    age: { "13-17": 0.27, "18-24": 0.48, "25-34": 0.17, "35+": 0.08 },
    women: 0.68,
    cities: {
      București: 0.31, "Cluj-Napoca": 0.15, Iași: 0.12, Timișoara: 0.08,
      Brașov: 0.07, Constanța: 0.06, Sibiu: 0.04, Oradea: 0.03,
    },
    captions: [
      "NOVA și frigiderul care a scris o piesă", "Când NOVA uită versurile la propriul concert",
      "Ce mănâncă NOVA înainte de concert", "NOVA râde de prima ei piesă",
      "Cafeaua pe rochia albă, cu 5 minute înainte", "NOVA în culise, fără filtru",
    ],
    comments: [
      "mor cu ea 😂😂", "la miezul nopții cânt asta în duș", "refrenul ăsta nu-mi iese din cap",
      "frigiderul merită credite pe piesă", "ea e sufletul petrecerii", "am dat replay de 10 ori",
      "trimis la toate prietenele mele 😭", "NOVA te rog vino la Iași!!", "cine altcineva cântă refrenul la 12 noaptea?",
      "rochia aia cu cafea e artă", "prea scurt, vreau tot interviul", "nu înțeleg ce e așa amuzant",
      "castraveții sunt secretul succesului 🥒", "miez de noapte și eu tot aici", "e așa naturală, o ador",
      "când vii la Cluj?", "am râs cu lacrimi", "piesa e ok, clipul e mai bun",
    ],
  },
  {
    campaign: "40000000-0000-4000-8000-000000000002",
    code: "2",
    // The other five wait for an answer: this campaign needs approval.
    clippers: [14, 13, 12, 12, 11, 10, 8],
    moments: ["quote", "performance", "behind_scenes", "funny", "emotional", "story"],
    hooks: ["bold_claim", "cold_open", "reaction", "text_teaser", "question"],
    lengths: [[21, 30], [15, 20], [31, 45], [46, 60]],
    platforms: ["youtube", "tiktok", "instagram"],
    hours: [[22, 25], [18, 21], [12, 17], [6, 11]],
    completion: [0.55, 0.22],
    skip: [0.31, 0.6],
    shareRate: 0.013,
    sendRate: 0.006,
    followsPer1000: 9,
    lift: 0.52,
    reach: 650,
    baseline: 31_000,
    age: { "13-17": 0.26, "18-24": 0.52, "25-34": 0.16, "35+": 0.06 },
    women: 0.29,
    cities: {
      București: 0.34, Constanța: 0.13, Craiova: 0.11, Ploiești: 0.08,
      Galați: 0.07, Pitești: 0.05, Bacău: 0.04, Buzău: 0.03,
    },
    captions: [
      "Radu K: betonul nu plânge", "Replica lui Radu K care a spart sala", "Radu K, freestyle la 2 noaptea",
      "Radu K despre cartier", "„Am crescut pe beton” — Radu K", "Radu K intră pe beat fără repetiție",
    ],
    comments: [
      "betonul nu plânge 🔥🔥", "ce replică, am înghețat", "bagă albumul frate", "cel mai tare din generația lui",
      "Constanța te așteaptă", "linia aia despre cartier m-a rupt", "flow nebun", "asta se ascultă noaptea în mașină",
      "am crescut pe beton și eu", "pune versurile în descriere", "nimeni nu scrie ca el", "bass-ul ăla 💀",
      "mai bună era prima piesă", "Craiova prezent!", "replica asta mi-o fac tatuaj", "live e și mai tare",
      "când e concertul?", "respect pentru muncă",
    ],
  },
  {
    campaign: "40000000-0000-4000-8000-000000000003",
    code: "3",
    clippers: [7, 9, 6, 8, 5, 7, 6, 13, 8, 7, 3, 1],
    moments: ["emotional", "story", "performance", "behind_scenes", "funny", "quote"],
    hooks: ["question", "text_teaser", "cold_open", "bold_claim", "reaction"],
    lengths: [[46, 60], [31, 45], [21, 30], [15, 20]],
    platforms: ["instagram", "tiktok", "youtube"],
    hours: [[12, 17], [18, 21], [6, 11], [22, 25]],
    completion: [0.41, 0.19],
    skip: [0.35, 0.55],
    shareRate: 0.011,
    sendRate: 0.031,
    followsPer1000: 3,
    lift: 0.21,
    reach: 480,
    baseline: 18_000,
    age: { "13-17": 0.05, "18-24": 0.22, "25-34": 0.41, "35+": 0.32 },
    women: 0.63,
    cities: {
      București: 0.27, Timișoara: 0.13, Brașov: 0.11, "Cluj-Napoca": 0.1,
      Sibiu: 0.07, Iași: 0.06, "Târgu Mureș": 0.05, Arad: 0.04,
    },
    captions: [
      "Scrisoarea pe care Ilinca Dor nu a trimis-o", "Ilinca Dor despre bunica ei", "Cum s-a născut „Scrisori”",
      "Ilinca Dor, vocea tremură la final", "Ce ai scrie cuiva care nu mai e?", "Ilinca Dor citește prima scrisoare",
    ],
    comments: [
      "am plâns, mulțumesc pentru piesa asta", "mi-a adus aminte de mama", "i-am trimis clipul surorii mele",
      "câtă sinceritate", "bunica mea avea exact cutia aia cu scrisori", "o ascult în fiecare dimineață",
      "am scris și eu o scrisoare după clip", "vocea ta vindecă", "la Timișoara am plâns toți",
      "mulțumesc că ai spus povestea asta", "tata nu mi-a spus niciodată cât mă iubește", "versurile parcă sunt despre mine",
      "e prea tristă pentru mine azi", "aștept concertul de la Brașov", "să nu te schimbi niciodată",
      "am găsit scrisorile bunicului în pod", "cea mai frumoasă baladă din ultimii ani", "ce emoție curată",
    ],
  },
];

const CLIPS = 80;
/** The clip with bought views. */
const FAKE = 7;
const COMMENTS = 150;
/** Commenters per artist. The first ones write a third of the comments. */
const FANS = 60;
const TOP_FANS = 10;
/** Invented. "demo" in the handle keeps it apart from real accounts. */
const HANDLES = [
  "pisica.dj", "luna.pe.bloc", "casti.rosii", "refren.pierdut", "lift.blocat",
  "cafea.rece", "randul.intai", "nor.de.vara", "tramvai.gol", "ceai.si.bass",
];
/** Clips per place in a ranking of 6, 5, 4 or 3 options. */
const SPREAD: Record<number, number[]> = {
  6: [22, 17, 15, 13, 9, 4],
  5: [25, 20, 17, 14, 4],
  4: [26, 22, 18, 14],
  3: [36, 26, 18],
};

/** Same numbers on every run (mulberry32). */
function randomFrom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const clipId = (persona: Persona, index: number) =>
  `da7a000${persona.code}-0000-4000-8000-${String(index).padStart(12, "0")}`;

const clipIds = (persona: Persona) =>
  Array.from({ length: CLIPS }, (_, i) => clipId(persona, i));
const clipperId = (index: number) =>
  `30000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
const CLIPPERS = Array.from({ length: 12 }, (_, i) => clipperId(i));
const CAMPAIGNS = PERSONAS.map(({ campaign }) => campaign);

const DAY = 24 * 3600_000;
/**
 * Section 27.6: before today one clipper has a streak of 2 days and one of 6. Both posted
 * today, so closing the day shows the 1.2 and the 1.5 multiplier. The values are the days,
 * counted back from today, on which they posted.
 */
const STREAKS: Record<string, number[]> = {
  [clipperId(0)]: [0, 1, 2, 3, 4, 5, 6],
  [clipperId(2)]: [0, 1, 2, 4, 5, 6, 7, 8],
};

const NEGATIVE = ["prea scurt, vreau tot interviul", "nu înțeleg ce e așa amuzant"];
const NEUTRAL = [
  "piesa e ok, clipul e mai bun", "când vii la Cluj?", "pune versurile în descriere",
  "mai bună era prima piesă", "când e concertul?", "e prea tristă pentru mine azi",
];
const ABOUT_ARTIST = /nova|\b(ea|el|lui|ta|te|vii)\b|ador/i;
const LYRICS = /miez|betonul|am crescut pe beton|scrisor/i;

/** Share of clips approved on the first try, by clipper. */
const FIRST_PASS = [0.95, 0.7, 0.85, 0.6, 0.9, 0.75, 0.5, 0.98, 0.8, 0.65, 0.9, 0.4];
const NOTES: Record<number, string> = {
  7: "Fac clipuri de trap de doi ani. Primul mi-a trecut de 100.000 de vizualizări.",
  8: "Sunt din Constanța și îl ascult pe Radu de la prima piesă.",
  10: "Montez zilnic, pot posta noaptea, când e publicul lui online.",
  11: "Abia încep, dar vreau să învăț.",
};

/** True when the campaigns have results that are not from here. */
export async function hasOtherData(): Promise<boolean> {
  const [results, own] = await Promise.all([
    must(() => db.from("campaign_results").select("id").in("campaign_id", CAMPAIGNS).limit(1)),
    must(() => db.from("submissions").select("id").in("id", PERSONAS.flatMap(clipIds)).limit(1)),
  ]);
  return results.length > 0 && own.length === 0;
}

/** What a rehearsal leaves behind: QR guests, and clips uploaded or asked for with the demo accounts. */
async function cleanRehearsal() {
  const guests = await must(() => db.from("profiles").select("id").eq("is_guest", true));
  // In groups, so the address of the request stays short.
  const groups = [CLIPPERS];
  for (let i = 0; i < guests.length; i += 50) {
    groups.push(guests.slice(i, i + 50).map(({ id }) => id));
  }
  for (const group of groups) {
    const uploads = await must(() =>
      db
        .from("submissions")
        .select("id, campaign_id, clipper_id, storage_path")
        .in("campaign_id", CAMPAIGNS)
        .in("clipper_id", group)
        .not("storage_path", "is", null),
    );
    // The clipper wrote this path. It may only point into their own folder.
    const files = uploads.flatMap(({ campaign_id, clipper_id, storage_path: file }) =>
      file?.startsWith(`${campaign_id}/${clipper_id}/`) && !file.includes("..") ? [file] : [],
    );
    if (files.length) await write(() => db.storage.from("submissions").remove(files));
    await write(() => db.from("submissions").delete().in("id", uploads.map(({ id }) => id)));
  }
  const ids = groups.slice(1);
  for (const group of ids) {
    await write(() => db.from("submissions").delete().in("clipper_id", group));
    await write(() => db.from("reward_claims").delete().in("clipper_id", group));
  }
  for (const group of groups) {
    const asked = await must(() =>
      db
        .from("library_clips")
        .select("id, campaign_id, submissions(id)")
        .eq("origin", "prompt")
        .in("requested_by", group),
    );
    for (const clip of asked) {
      // Someone else posted it: the clip stays, without its owner, who may be removed below.
      if (clip.submissions.length) {
        await write(() => db.from("library_clips").update({ requested_by: null }).eq("id", clip.id));
        continue;
      }
      const folder = `${clip.campaign_id}/${clip.id}`;
      const files = await must(() => db.storage.from("clips").list(folder));
      if (files.length) {
        await write(() => db.storage.from("clips").remove(files.map(({ name }) => `${folder}/${name}`)));
      }
      await write(() => db.from("library_clips").delete().eq("id", clip.id));
    }
  }
  // The sign-in stays, so a phone that is still on the page can choose a new nickname.
  for (const group of ids) await write(() => db.from("profiles").delete().in("id", group));
}

/** Removes the demo numbers and the rehearsals. Source videos and the library stay. */
export async function cleanDemo(): Promise<void> {
  // Results first: a reset that stops halfway then still counts as our own data.
  await write(() => db.from("campaign_results").delete().in("campaign_id", CAMPAIGNS));
  await cleanRehearsal();
  // An ended campaign opens again. The demo clippers lose the whole row below.
  await write(() =>
    db.from("clipper_stats").update({ final_rank: null }).in("campaign_id", CAMPAIGNS),
  );
  await write(() =>
    db.from("campaigns").update({ status: "live" }).in("id", CAMPAIGNS).eq("status", "ended"),
  );
  await write(() =>
    db.from("point_events").delete().eq("kind", "impact_bonus").in("campaign_id", CAMPAIGNS),
  );
  // In all campaigns, as the settled days: otherwise a day could be paid twice.
  await write(() =>
    db.from("point_events").delete().eq("kind", "streak_bonus").in("clipper_id", CLIPPERS),
  );
  for (const table of ["daily_settlements", "clipper_events"] as const) {
    await write(() => db.from(table).delete().in("clipper_id", CLIPPERS));
  }
  await write(() =>
    db.from("profiles").update({ streak_days: 0, streak_last_day: null }).in("id", CLIPPERS),
  );
  for (const table of ["campaign_members", "clipper_stats", "point_events"] as const) {
    await write(() =>
      db.from(table).delete().in("campaign_id", CAMPAIGNS).in("clipper_id", CLIPPERS),
    );
  }
  const missions = await must(() =>
    db.from("missions").select("id").in("campaign_id", CAMPAIGNS),
  );
  await write(() =>
    db
      .from("mission_progress")
      .delete()
      .in("clipper_id", CLIPPERS)
      .in("mission_id", missions.map(({ id }) => id)),
  );
  await write(() => db.from("clipper_achievements").delete().in("clipper_id", CLIPPERS));
  // By handle: a demo fan can be invited into any campaign, also one made by hand.
  await write(() => db.from("fan_invites").delete().like("handle", "@%.demo%"));
  for (const persona of PERSONAS) {
    // Metrics, audience, comments and scores go with them.
    await write(() => db.from("submissions").delete().in("id", clipIds(persona)));
  }
}

/** The AI texts. Kept on a reset, so the pages are full before the worker is done. */
export async function cleanBriefs(): Promise<void> {
  const campaigns = await must(() =>
    db.from("campaigns").select("artist_slug").in("id", CAMPAIGNS),
  );
  const slugs = campaigns.map(({ artist_slug }) => artist_slug);
  await write(() => db.from("artist_insights").delete().in("artist_slug", slugs));
}

export async function loadDemo(): Promise<void> {
  for (const persona of PERSONAS) await loadCampaign(persona);
  await loadClippers();
}

async function loadCampaign(persona: Persona) {
  const random = randomFrom(Number(persona.code) * 1000);
  const noise = (amount = 0.15) => 1 + (random() * 2 - 1) * amount;
  const shuffled = <T>(list: T[]): T[] =>
    list.map((value) => [random(), value] as const).sort((a, b) => a[0] - b[0]).map(([, value]) => value);
  const ranks = (options: number) =>
    shuffled(SPREAD[options].flatMap((clips, rank) => Array<number>(clips).fill(rank)));
  const places = {
    clipper: shuffled(persona.clippers.flatMap((clips, who) => Array<number>(clips).fill(who))),
    moment: ranks(6), hook: ranks(5), length: ranks(4), platform: ranks(3), hours: ranks(4),
  };
  /** 1 for the best place, 0 for the last. */
  const quality = (rank: number, options: number) => 1 - rank / (options - 1);
  const between = ([best, worst]: [number, number], share: number) => worst + (best - worst) * share;
  const pick = ([from, to]: [number, number]) => from + Math.floor(random() * (to - from + 1));

  const now = Date.now();
  const clips = Array.from({ length: CLIPS }, (_, i) => {
    const moment = quality(places.moment[i], 6);
    const hook = quality(places.hook[i], 5);
    const length = quality(places.length[i], 4);
    const platform = quality(places.platform[i], 3);
    const hours = quality(places.hours[i], 4);
    const reach =
      0.3 * moment + 0.23 * hook + 0.15 * length + 0.16 * platform + 0.16 * hours;
    const seconds = pick(persona.lengths[places.length[i]]);
    const completion = between(persona.completion, 0.6 * moment + 0.4 * length) * noise(0.1);
    const skip = between(persona.skip, hook) * noise(0.08);
    const views = Math.round(persona.reach * Math.exp(3.3 * reach) * noise(0.3));
    // One clip per artist has bought views.
    const fake = i === FAKE;
    const per = (rate: number) => Math.round(views * rate * noise() * (fake ? 0.02 : 1));
    const liked = 0.35 + 0.45 * moment + 0.1 * length + 0.2 * platform + 0.3 * hours;
    const hour = pick(persona.hours[places.hours[i]]) % 24;
    const day = new Date(now - (0.3 + random() * 9) * 24 * 3600_000).toISOString();

    // People leave in the first 3 seconds, then slowly. One spot loses more: the clip drags.
    const drop = Math.round(seconds * (0.35 + random() * 0.4));
    const retention = [100];
    for (let second = 1; second <= seconds; second++) {
      const target = second <= 3 ? 100 - (skip * 100 * second) / 3 : retention.at(-1)! * 0.985;
      retention.push(Math.round(second === drop ? target * 0.8 : target));
    }
    return {
      submission: {
        id: clipId(persona, i),
        campaign_id: persona.campaign,
        clipper_id: clipperId(places.clipper[i]),
        caption: `${persona.captions[i % persona.captions.length]} #ad`,
        platform: persona.platforms[places.platform[i]],
        status: "posted" as const,
        verdict_reason: "Clipul respectă toate regulile. Îl poți posta.",
        first_pass: random() < FIRST_PASS[places.clipper[i]],
        view_points_awarded: 0,
        moment_type: persona.moments[places.moment[i]],
        hook_type: persona.hooks[places.hook[i]],
        length_s: seconds,
        posted_hour: hour,
        posted_at: day,
        created_at: day,
      },
      metrics: {
        submission_id: clipId(persona, i),
        views: fake ? 48_000 : views,
        likes: per(0.06 * liked),
        comments: per(0.006 * liked),
        shares: per(persona.shareRate * liked),
        saves: per(0.01 * liked),
        sends: per(persona.sendRate * liked),
        follows: per((persona.followsPer1000 / 1000) * liked),
        profile_visits: per(0.012 * liked),
        sound_clicks: per(0.014 * liked),
        avg_watch_s: Math.round(completion * seconds * 10) / 10,
        completion_rate: Math.round(completion * 1000) / 1000,
        skip_rate: Math.round(skip * 1000) / 1000,
      },
      audience: {
        submission_id: clipId(persona, i),
        age: persona.age,
        gender: { f: persona.women, m: Math.round((1 - persona.women) * 100) / 100 },
        cities: Object.entries(persona.cities).map(([name, share]) => ({
          name,
          share: Math.round(share * noise() * 1000) / 1000,
        })),
        traffic: { for_you: 0.78, following: 0.09, search: 0.06, profile: 0.05, other: 0.02 },
        retention,
      },
    };
  });

  const beginners = new Set(persona.beginners?.map(clipperId));
  const theirs = clips.filter(({ submission }) => beginners.has(submission.clipper_id));
  const leastSeen = clips.toSorted((a, b) => a.metrics.views - b.metrics.views).slice(0, theirs.length);
  const free = leastSeen.filter((clip) => !theirs.includes(clip));
  for (const { submission } of theirs.filter((clip) => !leastSeen.includes(clip))) {
    const other = free.pop()!.submission;
    [submission.clipper_id, other.clipper_id] = [other.clipper_id, submission.clipper_id];
  }

  // The two streaks. Every clip goes before the hour it is now, so a day back is a calendar
  // day back. Own random numbers, so the rest of the demo stays the same.
  const clock = new Date(now).toLocaleTimeString("en-GB", { timeZone: "Europe/Bucharest" });
  const [hours, minutes] = clock.split(":").map(Number);
  const sinceMidnight = (hours * 60 + minutes) * 60_000;
  const jitter = randomFrom(Number(persona.code) * 1000 + 7);
  for (const [id, days] of Object.entries(STREAKS)) {
    clips.filter(({ submission }) => submission.clipper_id === id).forEach(({ submission }, i) => {
      const back = days[i % days.length] * DAY + jitter() * Math.min(sinceMidnight, 8 * 3600_000);
      submission.posted_at = submission.created_at = new Date(now - back).toISOString();
    });
  }

  // Points as if each clip had its reading on the day it was posted.
  const campaign = await must(() =>
    db
      .from("campaigns")
      .select("artist_slug, company_id, min_views_threshold, max_paid_views_per_clip, rate_per_1k_ron, campaign_points")
      .eq("id", persona.campaign)
      .single(),
  );
  const points = clips.flatMap(({ submission, metrics }) => {
    const { kinds, viewPoints } = computePoints({
      status: submission.status, views: metrics.views, firstPass: submission.first_pass,
      flagged: isSuspicious([metrics]), threshold: campaign.min_views_threshold,
      cap: campaign.max_paid_views_per_clip, rate: campaign.rate_per_1k_ron,
      campaignPoints: campaign.campaign_points,
    });
    submission.view_points_awarded = viewPoints;
    return Object.entries({ views: viewPoints, ...kinds }).filter(([, value]) => value).map(([kind, value]) => ({
      id: eventId(`${submission.id}:${kind}`), clipper_id: submission.clipper_id,
      campaign_id: persona.campaign, submission_id: submission.id, kind, points: value,
      created_at: submission.posted_at, day: dayString(submission.posted_at),
    }));
  });

  const results = Array.from({ length: 24 }, (_, i) => {
    const campaignDay = i - 14;
    const growth = campaignDay < 0 ? 0 : persona.lift * (0.4 + (1.2 * (campaignDay + 0.5)) / 10);
    return {
      campaign_id: persona.campaign,
      day: new Date(now - (23 - i) * 24 * 3600_000).toISOString().slice(0, 10),
      value: Math.round(persona.baseline * (1 + growth) * noise(0.04)),
      is_baseline: campaignDay < 0,
    };
  });
  const one = <T>(list: T[]): T => list[Math.floor(random() * list.length)];
  const happy = persona.comments.filter((body) => ![...NEGATIVE, ...NEUTRAL].includes(body));
  const aboutArtist = happy.filter((body) => ABOUT_ARTIST.test(body) || LYRICS.test(body));
  const comments = Array.from({ length: COMMENTS }, (_, i) => {
    const top = i < COMMENTS / 3;
    // Steep among the top fans too: the first one writes the most.
    const fan = top
      ? Math.floor(TOP_FANS * random() ** 1.4)
      : TOP_FANS + Math.floor(random() * (FANS - TOP_FANS));
    // An account lives on one platform, so it comments only on clips from there.
    const platform = persona.platforms[fan % persona.platforms.length];
    const { submission } = one(clips.filter((clip) => clip.submission.platform === platform));
    const body = one(!top || random() < 0.1 ? persona.comments : random() < 0.5 ? aboutArtist : happy);
    const posted = Date.parse(submission.created_at);
    return {
      submission_id: submission.id,
      platform,
      author_handle: `@${HANDLES[(fan + 3 * Number(persona.code)) % HANDLES.length]}.demo${persona.code}${Math.floor(fan / HANDLES.length)}`,
      comment_likes: Math.floor((top ? 60 : 15) * random() ** 2),
      created_at: new Date(posted + random() * (now - posted)).toISOString(),
      body,
      // Labelled here, so a reset does not keep the worker busy.
      sentiment: NEGATIVE.includes(body)
        ? "negative"
        : NEUTRAL.includes(body)
          ? "neutral"
          : "positive",
      mentions_artist: ABOUT_ARTIST.test(body),
      quotes_lyrics: LYRICS.test(body),
    };
  });

  await write(() => db.from("submissions").insert(clips.map(({ submission }) => submission)));
  await write(() => db.from("point_events").insert(points));
  await write(() => db.from("submission_metrics").insert(clips.map(({ metrics }) => metrics)));
  await write(() => db.from("submission_audience").insert(clips.map(({ audience }) => audience)));
  await write(() => db.from("campaign_results").insert(results));
  await write(() => db.from("comment_samples").insert(comments));
  await computeScoresForCampaign(persona.campaign);

  // The numbers are the same every time, so a brief from an earlier run still fits.
  const { artist_slug, company_id } = campaign;
  const [brief] = await must(() =>
    db.from("artist_insights").select("artist_slug").eq("artist_slug", artist_slug),
  );
  if (!brief) {
    await write(() =>
      db.from("jobs").insert({ type: "analyze_comments", payload: { artist_slug, company_id } }),
    );
  }
}

/**
 * The finished missions are already claimed. Left to claim on stage: the top ten mission of
 * the first clipper, and everything of the clippers who just started.
 */
async function claimMissions() {
  const [done, missions] = await Promise.all([
    must(() =>
      db.from("mission_progress").select("clipper_id, mission_id, completed_at")
        .in("clipper_id", CLIPPERS).not("completed_at", "is", null),
    ),
    must(() => db.from("missions").select("id, campaign_id, code, reward_points").in("campaign_id", CAMPAIGNS)),
  ]);
  const beginners = (PERSONAS[0].beginners ?? []).map(clipperId);
  const claims = done.flatMap(({ clipper_id, mission_id }) => {
    const mission = missions.find(({ id }) => id === mission_id);
    if (!mission || !clipper_id || !mission_id || beginners.includes(clipper_id)) return [];
    if (clipper_id === clipperId(0) && mission.code === "top_ten") return [];
    const at = new Date(Date.now() - DAY);
    return [{
      id: missionEventId(clipper_id, mission_id), clipper_id, campaign_id: mission.campaign_id,
      kind: `mission:${mission.code}`, points: mission.reward_points,
      created_at: at.toISOString(), day: dayString(at),
    }];
  });
  await write(() => db.from("point_events").insert(claims));
}

/** Memberships and applications, then points, missions and levels as after a review. */
async function loadClippers() {
  const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 3600_000).toISOString();
  const members = PERSONAS.flatMap(({ campaign, clippers }) =>
    clippers.map((_, index) => ({
      campaign_id: campaign,
      clipper_id: clipperId(index),
      status: "accepted",
      note: null,
      joined_at: daysAgo(10),
    })),
  );
  const closed = PERSONAS[1];
  const applicants = CLIPPERS.slice(closed.clippers.length).map((id, i) => ({
    campaign_id: closed.campaign,
    clipper_id: id,
    status: "requested",
    note: NOTES[closed.clippers.length + i] ?? null,
    joined_at: daysAgo((i + 1) / 8),
  }));
  await write(() => db.from("campaign_members").upsert([...members, ...applicants]));
  await recomputeBatch(db, members);
  await claimMissions();
  const now = new Date();
  await settleDays(Array.from({ length: 10 }, (_, i) => dayString(now, i - 10)), { clippers: CLIPPERS, seen: true });
  // Everybody: the reset also took bonuses from other clippers and from other campaigns.
  await recomputeBatch(db, await must(() => db.from("clipper_stats").select("clipper_id, campaign_id")));

  // The live simulator moves these: one clip of each leader in the first campaign.
  // Marked last, so a simulator that still runs cannot touch a half-loaded demo.
  const [live] = PERSONAS;
  const clips = await must(() =>
    db
      .from("submissions")
      .select("id, clipper_id")
      .not("clipper_id", "in", `(${(live.beginners ?? []).map(clipperId).join()})`)
      .in("id", Array.from({ length: CLIPS }, (_, i) => i).filter((i) => i !== FAKE).map((i) => clipId(live, i)))
      .order("id"),
  );
  const firstClips = new Map(clips.toReversed().map((clip) => [clip.clipper_id, clip.id]));
  await write(() =>
    db.from("submissions").update({ is_simulated: true }).in("id", [...firstClips.values()]),
  );
}

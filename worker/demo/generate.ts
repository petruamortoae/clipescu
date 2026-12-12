// Fictional numbers for the three artists of Label Demo, after the personas in shared PRD
// section 22.6: clips, results, comments, and the clippers behind them. For the analytics
// until supabase/seed-analytics.ts (Alex) exists. Its submissions have ids that start with
// "da7a", so they can be removed completely. Used by ../demo-data.ts and by /grup/demo.
import { earnings } from "@/lib/score/results";
import { computeScoresForCampaign } from "@/lib/score";
import type { Enums } from "@/types/database";
import { db, must, write } from "../db";

type Persona = {
  campaign: string;
  code: string;
  /** Clips of each demo clipper, 80 together. */
  clippers: number[];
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
    clippers: [9, 8, 7, 7, 6, 5, 5, 11, 9, 6, 4, 3],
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

const NEGATIVE = ["prea scurt, vreau tot interviul", "nu înțeleg ce e așa amuzant"];
const NEUTRAL = [
  "piesa e ok, clipul e mai bun", "când vii la Cluj?", "pune versurile în descriere",
  "mai bună era prima piesă", "când e concertul?", "e prea tristă pentru mine azi",
];
const ABOUT_ARTIST = /nova|\b(ea|el|lui|ta|te|vii)\b|ador/i;
const LYRICS = /miez|betonul|am crescut pe beton|scrisor/i;

/** Share of clips approved on the first try, by clipper. */
const FIRST_PASS = [0.95, 0.7, 0.85, 0.6, 0.9, 0.75, 0.5, 0.98, 0.8, 0.65, 0.9, 0.4];
/** From earlier campaigns, so the applicants do not look the same. */
const EARLIER: Record<number, string[]> = {
  0: ["top_10", "streak_7"],
  3: ["own_angle_3"],
  7: ["podium", "top_10", "streak_7", "own_angle_3", "views_100k"],
  8: ["own_angle_3", "top_10"],
  10: ["streak_7"],
};
const NOTES: Record<number, string> = {
  7: "Fac clipuri de trap de doi ani. Primul mi-a trecut de 100.000 de vizualizări.",
  8: "Sunt din Constanța și îl ascult pe Radu de la prima piesă.",
  10: "Montez zilnic, pot posta noaptea, când e publicul lui online.",
  11: "Abia încep, dar vreau să învăț.",
};
const LEVELS: [from: number, name: string][] = [
  [50_000, "Platina"], [10_000, "Aur"], [2_000, "Argint"], [0, "Bronz"],
];

/** True when the campaigns have results that are not from here. */
export async function hasOtherData(): Promise<boolean> {
  const [results, own] = await Promise.all([
    must(() => db.from("campaign_results").select("id").in("campaign_id", CAMPAIGNS).limit(1)),
    must(() => db.from("submissions").select("id").in("id", PERSONAS.flatMap(clipIds)).limit(1)),
  ]);
  return results.length > 0 && own.length === 0;
}

/** Removes the demo numbers. Uploaded videos, library clips and other clips stay. */
export async function cleanDemo(): Promise<void> {
  // Results first: a reset that stops halfway then still counts as our own data.
  await write(() => db.from("campaign_results").delete().in("campaign_id", CAMPAIGNS));
  for (const table of ["campaign_members", "clipper_stats"] as const) {
    await write(() =>
      db.from(table).delete().in("campaign_id", CAMPAIGNS).in("clipper_id", CLIPPERS),
    );
  }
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
  const loaded: Loaded[] = [];
  for (const persona of PERSONAS) loaded.push(await loadCampaign(persona));
  await loadClippers(loaded);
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
        // The live simulator moves these: one clip of each clipper in the first campaign.
        is_simulated: persona.code === "1" && places.clipper.indexOf(places.clipper[i]) === i,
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
  await write(() => db.from("submission_metrics").insert(clips.map(({ metrics }) => metrics)));
  await write(() => db.from("submission_audience").insert(clips.map(({ audience }) => audience)));
  await write(() => db.from("campaign_results").insert(results));
  await write(() => db.from("comment_samples").insert(comments));
  await computeScoresForCampaign(persona.campaign);

  const campaign = await must(() =>
    db
      .from("campaigns")
      .select(
        "artist_slug, company_id, campaign_points, rate_per_1k_ron, min_views_threshold, max_paid_views_per_clip",
      )
      .eq("id", persona.campaign)
      .single(),
  );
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
  return {
    campaign: { ...campaign, id: persona.campaign },
    clips: clips.flatMap(({ submission, metrics }, i) =>
      i === FAKE ? [] : [{ ...submission, views: metrics.views }],
    ),
  };
}
type Loaded = Awaited<ReturnType<typeof loadCampaign>>;

/** Memberships, applications, levels and achievements that fit the clips above. */
async function loadClippers(campaigns: Loaded[]) {
  const names = await must(() =>
    db.from("profiles").select("id, display_name").in("id", CLIPPERS),
  );
  const scores = await must(() =>
    db.from("scores").select("submission_id, total").in("submission_id", PERSONAS.flatMap(clipIds)),
  );
  const scoreOf = new Map(scores.map((row) => [row.submission_id, Number(row.total)]));
  const now = Date.now();
  const daysAgo = (days: number) => new Date(now - days * 24 * 3600_000).toISOString();

  const people = CLIPPERS.map((id, index) => {
    const stats = campaigns.flatMap(({ campaign, clips }) => {
      const own = clips.filter((clip) => clip.clipper_id === id);
      if (own.length === 0) return [];
      const sum = (value: (clip: (typeof own)[number]) => number) =>
        own.reduce((total, clip) => total + value(clip), 0);
      return [
        {
          campaign_id: campaign.id,
          clipper_id: id,
          display_name: names.find((one) => one.id === id)?.display_name ?? "Clipper",
          // Shared PRD, sections 16 and 23.2, without the streak and impact bonuses.
          points: sum(
            ({ views, first_pass }) =>
              (views >= campaign.min_views_threshold ? campaign.campaign_points : 0) +
              Math.min(5000, Math.floor(views / 100)) +
              (first_pass ? 50 : 0),
          ),
          verified_views: sum(({ views }) => views),
          approved_clips: own.length,
          earnings_ron: Math.round(sum(({ views }) => earnings(views, campaign))),
          superfan_score: Math.round((sum((clip) => scoreOf.get(clip.id) ?? 0) / own.length) * 10) / 10,
          streak_days: EARLIER[index]?.includes("streak_7") ? 7 : index % 4,
        },
      ];
    });
    const points = stats.reduce((total, row) => total + row.points, 0);
    const level = LEVELS.find(([from]) => points >= from)![1];
    const clips = campaigns.flatMap((one) => one.clips.filter((clip) => clip.clipper_id === id));
    const codes = [
      ...(clips.length ? ["first_clip"] : []),
      ...(clips.filter((clip) => clip.first_pass).length >= 5 ? ["first_pass_5"] : []),
      ...(clips.some(({ views }) => views >= 10_000) ? ["views_10k"] : []),
      ...(clips.length >= 10 && FIRST_PASS[index] >= 0.8 ? ["clean_10"] : []),
      ...(stats.length === 3 ? ["multi_artist"] : []),
      ...(EARLIER[index] ?? []),
    ];
    return { id, index, stats: stats.map((row) => ({ ...row, level })), codes };
  });

  await write(() => db.from("clipper_stats").upsert(people.flatMap(({ stats }) => stats)));
  await write(() =>
    db.from("clipper_achievements").upsert(
      people.flatMap(({ id, index, codes }) =>
        codes.map((achievement_code, i) => ({
          clipper_id: id,
          achievement_code,
          unlocked_at: daysAgo(2 + index + 9 * (codes.length - i)),
        })),
      ),
    ),
  );
  const closed = PERSONAS[1];
  const members = people.flatMap(({ id, stats }) =>
    stats.map(({ campaign_id }) => ({
      campaign_id,
      clipper_id: id,
      status: "accepted",
      note: null,
      joined_at: daysAgo(10),
    })),
  );
  const applicants = people.slice(closed.clippers.length).map(({ id, index }, i) => ({
    campaign_id: closed.campaign,
    clipper_id: id,
    status: "requested",
    note: NOTES[index] ?? null,
    joined_at: daysAgo((i + 1) / 8),
  }));
  await write(() => db.from("campaign_members").upsert([...members, ...applicants]));
}

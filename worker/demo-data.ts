// Fictional numbers for the three artists of Label Demo, after the personas in shared PRD
// section 22.6. For building and showing the analytics until supabase/seed-analytics.ts
// (Alex) exists. Everything it writes hangs on submissions with ids that start with
// "da7a", so it can be removed completely.
//
//   npx tsx --env-file=.env.local worker/demo-data.ts load
//   npx tsx --env-file=.env.local worker/demo-data.ts clean
import { computeScoresForCampaign } from "@/lib/score";
import type { Enums } from "@/types/database";
import { db, must, write } from "./db";

type Persona = {
  campaign: string;
  code: string;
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
  cities: string[];
  captions: string[];
  comments: string[];
};

const PERSONAS: Persona[] = [
  {
    campaign: "40000000-0000-4000-8000-000000000001",
    code: "1",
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
    cities: ["București", "Cluj-Napoca", "Iași", "Timișoara", "Brașov"],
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
    cities: ["București", "Constanța", "Craiova", "Galați", "Ploiești"],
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
    cities: ["București", "Timișoara", "Brașov", "Sibiu", "Oradea"],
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
const COMMENTS = 150;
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

async function clean() {
  for (const persona of PERSONAS) {
    const ids = Array.from({ length: CLIPS }, (_, i) => clipId(persona, i));
    // Metrics, audience, comments and scores go with them.
    await write(() => db.from("submissions").delete().in("id", ids));
    await write(() => db.from("campaign_results").delete().eq("campaign_id", persona.campaign));
    const { artist_slug } = await must(() =>
      db.from("campaigns").select("artist_slug").eq("id", persona.campaign).single(),
    );
    await write(() => db.from("artist_insights").delete().eq("artist_slug", artist_slug));
  }
  console.log("Demo numbers removed.");
}

async function load(persona: Persona) {
  const random = randomFrom(Number(persona.code) * 1000);
  const noise = (amount = 0.15) => 1 + (random() * 2 - 1) * amount;
  const shuffled = <T>(list: T[]): T[] =>
    list.map((value) => [random(), value] as const).sort((a, b) => a[0] - b[0]).map(([, value]) => value);
  const ranks = (options: number) =>
    shuffled(SPREAD[options].flatMap((clips, rank) => Array<number>(clips).fill(rank)));
  const places = {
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
    const fake = i === 7;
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
        clipper_id: `30000000-0000-4000-8000-${String(1 + ((i * 7) % 12)).padStart(12, "0")}`,
        caption: `${persona.captions[i % persona.captions.length]} #ad`,
        platform: persona.platforms[places.platform[i]],
        status: "posted" as const,
        verdict_reason: "Clipul respectă toate regulile. Îl poți posta.",
        first_pass: random() < 0.75,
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
        cities: persona.cities.map((name, rank) => ({
          name,
          share: Math.round([0.31, 0.14, 0.11, 0.07, 0.05][rank] * noise() * 100) / 100,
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
  const comments = Array.from({ length: COMMENTS }, () => {
    const { submission } = clips[Math.floor(random() * CLIPS)];
    return {
      submission_id: submission.id,
      platform: submission.platform,
      body: persona.comments[Math.floor(random() * persona.comments.length)],
    };
  });

  await write(() => db.from("submissions").insert(clips.map(({ submission }) => submission)));
  await write(() => db.from("submission_metrics").insert(clips.map(({ metrics }) => metrics)));
  await write(() => db.from("submission_audience").insert(clips.map(({ audience }) => audience)));
  await write(() => db.from("campaign_results").insert(results));
  await write(() => db.from("comment_samples").insert(comments));
  await computeScoresForCampaign(persona.campaign);

  const { artist_slug, company_id } = await must(() =>
    db.from("campaigns").select("artist_slug, company_id").eq("id", persona.campaign).single(),
  );
  await write(() =>
    db.from("jobs").insert({ type: "analyze_comments", payload: { artist_slug, company_id } }),
  );
  console.log(`${artist_slug}: ${CLIPS} clips, ${COMMENTS} comments. Brief queued for the worker.`);
}

async function main() {
  const command = process.argv[2];
  if (command !== "load" && command !== "clean") throw new Error("Use: load | clean");
  if (process.env.DEMO_MODE !== "true") throw new Error("Only with DEMO_MODE=true.");
  if (command === "load") {
    // Alex's seed writes the same campaigns. Two sets would add up.
    const real = await must(() =>
      db
        .from("campaign_results")
        .select("id")
        .in("campaign_id", PERSONAS.map(({ campaign }) => campaign))
        .limit(1),
    );
    if (real.length) throw new Error("These campaigns already have results. Run clean first.");
    for (const persona of PERSONAS) await load(persona);
  } else await clean();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

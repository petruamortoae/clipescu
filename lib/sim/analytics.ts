import { createHash } from "node:crypto";
import type { TablesInsert } from "@/types/database";
import { affinity, drawAudience, drawMetrics, hooks, lengths, moments, noise, type Persona } from "./personas";

export const demoClippers = Array.from({ length: 12 }, (_, i) =>
  "30000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"));

export function demoId(key: string) {
  const h = createHash("sha256").update("clipescu:demo:" + key).digest("hex");
  return [h.slice(0, 8), h.slice(8, 12), "4" + h.slice(13, 16), "b" + h.slice(17, 20), h.slice(20, 32)].join("-");
}

const comments = {
  NOVA1: [
    ["Am râs și am dat replay", "Expresia ei de la final e totul", "Am trimis asta în grup", "Ce față a făcut", "Așa dansez și eu"],
    ["„Miez de noapte” și iar cânt prin casă", "„La miez de noapte” mi-a rămas în cap", "„Miez de noapte” pe repeat", "„La miez de noapte” e refrenul verii", "„Miez de noapte” sună tare"],
    ["NOVA are o energie aparte", "Vrem mai multe cadre cu NOVA", "NOVA în culise e genială", "Când vine NOVA la noi?", "NOVA face ziua mai bună"],
  ],
  RADU1: [
    ["Intrarea pe beat e altceva", "A rupt scena", "Se aude tot blocul", "Basul ăsta cere căști", "Ce flow pe ultima parte"],
    ["„Betonul ține minte” e replica anului", "„Betonul ține minte” pe repeat", "„Strada nu doarme” m-a prins", "„Din asfalt spre cer” e tare", "„Blocul meu” se aude peste tot"],
    ["Radu K a ridicat ștacheta", "Când vine Radu K în Craiova?", "Radu K merită scena mare", "Radu K live e și mai bun", "Radu K a prins perfect cartierul"],
  ],
  ILIN1: [
    ["M-am gândit la mama", "Am plâns în autobuz", "Mi-am găsit scrisorile vechi", "Îmi amintește de casă", "Mi-am sunat sora după clipul ăsta"],
    ["„Scrisori fără adresă” m-a atins", "„Îți scriu din nou” spune tot", "„Mai lasă o lumină” mi-a rămas în minte", "„Acasă te aștept” îmi dă fiori", "„Păstrez scrisorile” e versul meu preferat"],
    ["Mulțumesc, Ilinca Dor", "Ilinca Dor cântă ce simt", "Ilinca Dor mi-a făcut seara mai frumoasă", "Ilinca Dor are o voce caldă", "Vreau să o aud pe Ilinca Dor live"],
  ],
};
const endings = ["", " ❤️", "!", "…", " 🫶", ", sincer.", " 🥹", ". Ce piesă!", ". Mai vreau!", ". De fiecare dată."];
const hours = [[7, 9, 10, 11], [12, 14, 15, 17], [18, 19, 20, 21], [22, 23, 0, 1]];
const clock = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Bucharest", hour: "2-digit", hourCycle: "h23" });

type Comment = {
  submission_id: string; platform: Persona["platforms"][number]; sentiment: string; quotes_lyrics: boolean;
};

// A fan is identified by platform AND handle. Match writers to the existing
// texts, preserving comment IDs, clip attribution, sentiment and lyrics.
function assignAuthors(p: Persona, comments: Comment[]) {
  const handles = new Map<Comment, string>();
  // 50 comments by ten regulars. Each platform has an even number of
  // comments left for the other 50 writers, who each post twice.
  const counts = [[8, 6, 5, 4], [7, 5, 4, 3], [5, 3]];
  let regular = 0;
  let occasional = 10;
  for (const [platformIndex, platform] of p.platforms.entries()) {
    const pool = comments.filter((c) => c.platform === platform);
    for (const count of counts[platformIndex]) {
      const handle = p.handles[regular++];
      const visited = new Set<string>();
      for (let i = 0; i < count; i++) {
        const lyric = i < Math.ceil(count * .6);
        const positive = !(count >= 7 && i === count - 1);
        const available = (c: Comment) => !visited.has(c.submission_id);
        const preferred = pool.find((c) => available(c) && c.quotes_lyrics === lyric &&
          (c.sentiment === "positive") === positive);
        const comment = preferred ?? pool.find((c) => available(c) && c.sentiment === "positive") ?? pool.find(available);
        if (!comment) throw new Error("Too few distinct posts on " + platform);
        visited.add(comment.submission_id);
        handles.set(comment, handle);
        pool.splice(pool.indexOf(comment), 1);
      }
    }
    if (pool.length % 2 !== 0) throw new Error("Unbalanced demo comments on " + platform);
    // Each post has at most four comments. Pair the two sorted halves so
    // occasional fans also leave their two comments on different clips.
    pool.sort((a, b) => a.submission_id.localeCompare(b.submission_id));
    const half = pool.length / 2;
    for (let i = 0; i < half; i++) {
      const handle = p.handles[occasional++];
      handles.set(pool[i], handle);
      handles.set(pool[i + half], handle);
    }
  }
  if (handles.size !== comments.length || occasional !== p.handles.length) throw new Error("Incomplete fan pool");
  return handles;
}

export function buildAnalytics(p: Persona, campaignId: string, startDay: string) {
  let state = parseInt(demoId(p.code).slice(0, 8), 16);
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const day = (offset: number) => Date.parse(startDay + "T00:00:00Z") + offset * 86400000;
  const members = p.code === "RADU1" ? demoClippers.slice(0, 7) : demoClippers;
  const others = moments.filter((m) => !p.best.includes(m) && m !== p.worst);
  const momentGroups = [p.best[0], p.best[1], others[0], others[1], p.worst, others[2]];
  const remainingLengths = lengths.filter((_, i) => i !== p.length);
  const otherHooks = hooks.filter((hook) => hook !== p.hook);
  const otherHours = [0, 1, 2, 3].filter((h) => h !== p.hour);
  const schedule = [[0, p.hour], [0, p.hour], [1, p.hour], [0, otherHours[0]],
    [1, otherHours[1]], [2, otherHours[2]], [2, otherHours[0]], [1, otherHours[2]]];
  const clips = Array.from({ length: 40 }, (_, i) => {
    const id = demoId(p.code + ":clip:" + i);
    const group = [10, 18, 24, 30, 37, 40].findIndex((end) => i < end);
    const [platform, block] = schedule[Math.floor(i / 5)];
    const hour = hours[block][i % 4];
    const [lo, hi] = i < 10 ? lengths[p.length] : remainingLengths[(i - 10) % 3];
    const length = lo + Math.floor(random() * (hi - lo + 1));
    const attrs = {
      platform: p.platforms[platform], moment_type: momentGroups[group],
      hook_type: i % 5 === 0 ? p.hook : otherHooks[i % 5 - 1], posted_hour: hour, length_s: length,
    };
    const { channel, quality, fit, timing } = affinity(p, attrs);
    const views = Math.round((i === 0 ? 123000 : 1500 + 18100 * fit ** 2) * noise(random));
    const reach = drawMetrics(p, attrs, views, random);
    const rate = .024 + .033 * channel + .031 * timing + .012 * quality;
    const metric = {
      ...reach, id: demoId(id + ":metrics"), submission_id: id, views,
      likes: Math.round(views * rate * noise(random)), comments: Math.round(views * .006 * noise(random)),
      shares: Math.round(views * p.shares * (.58 + .84 * fit) * noise(random)),
      saves: Math.round(views * .01 * noise(random)), is_simulated: true,
    };
    const date = day((i * 3 + platform) % 10);
    const referenceHour = hour < 3 ? 0 : 12;
    const offset = Number(clock.format(date + referenceHour * 3600000)) - referenceHour;
    const posted = date + ((hour - offset) * 60 + (i * 7) % 60) * 60000;
    const author = members[(i + (p.code === "NOVA1" ? 0 : p.code === "RADU1" ? 2 : 5)) % members.length];
    const submission = {
      ...attrs, id, campaign_id: campaignId, clipper_id: author, status: "posted" as const,
      first_pass: (i + group) % 5 !== 3, is_simulated: true,
      caption: p.artist + " — " + p.track + " · " + ["Refrenul", "Din culise", "În studio", "Live"][i % 4] + " #ad",
      posted_at: new Date(posted).toISOString(), created_at: new Date(posted - 600000).toISOString(),
    } satisfies TablesInsert<"submissions">;
    return {
      submission, metric: { ...metric, captured_at: new Date(posted + 3600000).toISOString() },
      audience: { submission_id: id, ...drawAudience(p, length, reach, random) },
    };
  });

  const results = Array.from({ length: 24 }, (_, i) => {
    const baseline = i < 14;
    const index = baseline ? i : i - 14;
    const mean = p.code === "NOVA1" ? 4200 : p.code === "RADU1" ? 3100 : 2600;
    const variation = [0, -180, 90, 260, -65, 110, -70][Math.floor(index / 2)] * (index % 2 ? -1 : 1);
    const value = Math.round(mean * (baseline ? 1 : 1 + p.lift)) + variation;
    const isoDay = new Date(day(i - 14)).toISOString().slice(0, 10);
    return { id: demoId(campaignId + isoDay), campaign_id: campaignId, day: isoDay, value, is_baseline: baseline };
  });
  const lines = comments[p.code as keyof typeof comments];
  const messages = Array.from({ length: 150 }, (_, i) => {
    const clip = clips[(i * 13) % clips.length].submission;
    const topic = i % 3;
    const body = lines[topic][Math.floor(i / 3) % 5] + endings[Math.floor(i / 15)];
    const negative = i % 19 === 0;
    return {
      id: demoId(p.code + ":comment:" + i), submission_id: clip.id, platform: clip.platform,
      body: negative ? "Mi se pare că montajul se termină prea brusc." : body,
      sentiment: negative ? "negative" : body.includes("?") ? "neutral" : "positive",
      mentions_artist: !negative && topic === 2, quotes_lyrics: !negative && topic === 1,
      created_at: new Date(Date.parse(clip.posted_at) + (i + 1) * 20000).toISOString(),
    };
  });
  const authors = assignAuthors(p, messages);
  const samples = messages.map((message) => ({
    ...message,
    author_handle: authors.get(message)!,
    comment_likes: Math.round(random() ** 3 * (message.quotes_lyrics ? 180 : 90)),
  }));
  return { clips, results, samples, members };
}

import type { Enums } from "@/types/database";

export const moments = ["funny", "emotional", "quote", "performance", "behind_scenes", "story"] as const;
export const hooks = ["question", "bold_claim", "cold_open", "text_teaser", "reaction"] as const;
export const lengths = [[15, 20], [21, 30], [31, 45], [46, 60]] as const;
type Platform = Enums<"platform_t">;
type Moment = typeof moments[number];
type Hook = typeof hooks[number];
export type ClipAttributes = {
  moment_type: string | null; hook_type: string | null; platform: Platform;
  length_s: number | null; posted_hour: number | null;
};
// Artist-specific, intentionally fictional handles. A prefix is part of every
// name, including when a platform displays the handle without its leading @.
function demoHandles(artist: string) {
  const motifs = ["luna", "cadru", "nor", "pixel", "ritm", "ecou", "vers", "disc", "vis", "film"];
  const colors = ["mov", "verde", "roz", "indigo", "auriu", "turcoaz"];
  return colors.flatMap((_, i) => motifs.map((motif, j) =>
    "demo_" + artist + "_" + motif + "_" + colors[(i + j) % colors.length]));
}

export type Persona = {
  code: string; artist: string; track: string; ages: [number, number, number, number]; female: number;
  cities: [name: string, share: number][]; handles: string[];
  platforms: Platform[]; hour: number; best: [Moment, Moment]; worst: Moment;
  hook: Hook; length: number; completion: [number, number]; skip: [number, number];
  shares: number; follows: number; sends: number; lift: number;
};

export const personas = {
  nova: {
    code: "NOVA1", artist: "NOVA", track: "Miez de noapte", ages: [.27, .48, .17, .08], female: .68,
    cities: [
      ["București", .31], ["Cluj-Napoca", .15], ["Iași", .12], ["Timișoara", .08],
      ["Brașov", .07], ["Constanța", .06], ["Sibiu", .04], ["Oradea", .03],
    ],
    handles: demoHandles("nova"),
    platforms: ["tiktok", "instagram", "youtube"], hour: 2, best: ["funny", "behind_scenes"],
    worst: "story", hook: "reaction", length: 0, completion: [.62, .24], skip: [.28, .58],
    shares: .024, follows: .004, sends: .009, lift: .38,
  },
  "radu-k": {
    code: "RADU1", artist: "Radu K", track: "Betonul", ages: [.24, .52, .16, .08], female: .29,
    cities: [
      ["București", .34], ["Constanța", .13], ["Craiova", .11], ["Ploiești", .08],
      ["Galați", .07], ["Pitești", .05], ["Bacău", .04], ["Buzău", .03],
    ],
    handles: demoHandles("radu"),
    platforms: ["youtube", "tiktok", "instagram"], hour: 3, best: ["quote", "performance"],
    worst: "emotional", hook: "bold_claim", length: 1, completion: [.55, .22], skip: [.31, .60],
    shares: .012, follows: .009, sends: .006, lift: .52,
  },
  "ilinca-dor": {
    code: "ILIN1", artist: "Ilinca Dor", track: "Scrisori", ages: [.05, .20, .41, .34], female: .63,
    cities: [
      ["București", .27], ["Timișoara", .13], ["Brașov", .11], ["Cluj-Napoca", .10],
      ["Sibiu", .07], ["Iași", .06], ["Târgu Mureș", .05], ["Arad", .04],
    ],
    handles: demoHandles("ilinca"),
    platforms: ["instagram", "tiktok", "youtube"], hour: 1, best: ["emotional", "story"],
    worst: "funny", hook: "question", length: 3, completion: [.41, .19], skip: [.35, .55],
    shares: .015, follows: .005, sends: .031, lift: .21,
  },
} satisfies Record<string, Persona>;

export type Random = () => number;
export const noise = (random: Random) => .85 + .3 * random();
export function hourBlock(hour: number) {
  return hour >= 22 || hour < 2 ? 3 : hour >= 18 ? 2 : hour >= 12 ? 1 : 0;
}

export function affinity(p: Persona, clip: ClipAttributes) {
  const block = hourBlock(clip.posted_hour ?? 12);
  const moment = clip.moment_type;
  const quality = moment === p.best[0] ? 1 : moment === p.best[1] ? .8 : moment === p.worst ? 0 : .46;
  const length = lengths.findIndex(([min, max]) => (clip.length_s ?? 20) >= min && (clip.length_s ?? 20) <= max);
  const channel = [1, .53, .16][p.platforms.indexOf(clip.platform)] ?? .5;
  const timing = block === p.hour ? 1 : .35;
  const fit = .42 * quality + .24 * Number(length === p.length) + .21 * channel + .13 * timing;
  return { quality, fit, channel, timing, length };
}

export function drawMetrics(p: Persona, clip: ClipAttributes, views: number, random: Random = Math.random) {
  const { quality, fit, length } = affinity(p, clip);
  const [best, worst] = p.completion;
  const [low, high] = p.skip;
  const hook = clip.hook_type === p.hook ? low : clip.hook_type === "cold_open" ? high : (low + high) / 2;
  const skip = Math.min(.85, hook * noise(random));
  const seconds = clip.length_s || 20;
  const target = worst + (best - worst) * (.78 * quality + .22 * Number(length === p.length));
  const completion = Math.min(1 - skip + 1.5 * skip / seconds, target * noise(random));
  const count = (rate: number) => Math.round(views * rate * (.62 + .76 * fit) * noise(random));
  const avg = Math.round(completion * seconds * 100) / 100;
  return {
    avg_watch_s: avg, completion_rate: Number((avg / seconds).toFixed(5)), skip_rate: Number(skip.toFixed(5)),
    sends: count(p.sends), profile_visits: count(.046), follows: count(p.follows), sound_clicks: count(.061),
  };
}

// Fit a decreasing survival curve to both the three-second drop and average watch time.
function retention(length: number, skip: number, average: number) {
  const start = [100, 100 - skip * 60, 100 - skip * 85, 100 - skip * 100];
  const curve = (power: number) => start.concat(Array.from({ length: length - 3 }, (_, i) =>
    start[3] * Math.pow(1 - (i + 1) / (length - 2), power)));
  let low = 0, high = 100;
  for (let i = 0; i < 16; i++) {
    const mid = (low + high) / 2;
    const values = curve(mid);
    const area = (values.reduce((sum, value) => sum + value, 0) - (100 + values[length]) / 2) / 100;
    if (area > average) low = mid;
    else high = mid;
  }
  return curve(high).map(Math.round);
}

export function drawAudience(p: Persona, length = 30, metrics?: { skip_rate: number; avg_watch_s: number },
  random: Random = Math.random) {
  const split = (weights: number[]) => {
    const draws = weights.map((value) => value * noise(random));
    const total = draws.reduce((a, b) => a + b, 0);
    return draws.map((value) => value / total);
  };
  const age = split(p.ages);
  const [f, m] = split([p.female, 1 - p.female]);
  const [for_you, following, search, profile, other] = split([.76, .11, .06, .05, .02]);
  // Keep the five original random draws so a v1.4 rerun reproduces every
  // existing clip. Pair the three smaller cities with the opposite variation.
  // Never normalize these shares: the balance belongs to unlisted cities.
  const factors = Array.from({ length: 5 }, () => noise(random));
  factors.push(2 - factors[0], 2 - factors[1], 2 - factors[2]);
  const cities = p.cities.map(([name, share], i) => ({ name, share: share * factors[i] }));
  return {
    age: { "13-17": age[0], "18-24": age[1], "25-34": age[2], "35+": age[3] },
    gender: { f, m }, cities, traffic: { for_you, following, search, profile, other },
    retention: retention(Math.max(4, Math.round(length)), metrics?.skip_rate ?? p.skip[0],
      metrics?.avg_watch_s ?? length * p.completion[0]),
  };
}

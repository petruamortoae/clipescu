import { dayString } from "../points/rules";
import type { TrophyCode } from "./catalogue";

/** Only approved clips count, so the caller passes only those. */
export type TrophyClip = {
  id: string; artist: string | null; firstPass: boolean; at: string; verifiedViews: number; shares: number;
};
export type TrophyInput = {
  clips: TrophyClip[];
  /** Final ranks of the campaigns that ended, by campaign. */
  ranks: { campaignId: string; rank: number }[];
  firstCampaign: string | null;
  /** Clips with a reading of exactly 777,777 views. */
  jackpots: ReadonlySet<string>;
  /** First and last day of the launch, "2026-12-12". */
  launch: { start: string; end: string };
};
export type TrophyValue = { value: number; eligible: boolean };

const MIDAS_VIEWS = 100_000;
const MIDAS_SET = 5;

/**
 * Section 26.2: the value of every trophy. Values never go down and tiers come from the
 * thresholds, both in the database. `og-clipper` is open for everybody here: who is among the
 * first 100 is decided in the database, in one place.
 */
export function trophyValues({ clips, ranks, firstCampaign, jackpots, launch }: TrophyInput): Record<TrophyCode, TrophyValue> {
  const open = (value: number) => ({ value, eligible: true });
  const perArtist = new Map<string, number>();
  for (const { artist } of clips) if (artist) perArtist.set(artist, (perArtist.get(artist) ?? 0) + 1);
  const within = (best: number) => ranks.filter(({ rank }) => rank <= best).length;
  const days = clips.map(({ at }) => dayString(at)).sort();
  const months = new Set(days.map((day) => day.slice(0, 7)));
  const launched = days.find((day) => day >= launch.start && day <= launch.end);
  const byTime = clips.toSorted((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
  const jackpot = byTime.findIndex(({ id }) => jackpots.has(id));
  return {
    "primul-cut": open(clips.length),
    "din-prima": open(clips.filter(({ firstPass }) => firstPass).length),
    "mana-lui-midas": open(Math.floor(clips.filter(({ verifiedViews }) => verifiedViews >= MIDAS_VIEWS).length / MIDAS_SET)),
    "top-10": open(within(10)),
    podium: open(within(3)),
    campion: open(within(1)),
    "da-mai-departe": open(Math.max(0, ...clips.map(({ shares }) => shares))),
    "multi-artist": open(perArtist.size),
    "fan-adevarat": open(Math.max(0, ...perArtist.values())),
    veteran: open(months.size),
    "og-clipper": open(clips.length),
    "founding-member": {
      eligible: launched !== undefined,
      value: launched ? [...months].filter((month) => month >= launched.slice(0, 7)).length : 0,
    },
    jackpot: { eligible: jackpot >= 0, value: jackpot >= 0 ? byTime.length - jackpot : 0 },
    "dark-horse": {
      eligible: ranks.some(({ campaignId, rank }) => campaignId === firstCampaign && rank === 1),
      value: within(1),
    },
  };
}

import { CATALOGUE, isTrophy, TIERS, TROPHY_CODES } from "@/lib/achievements/catalogue";
import { cn } from "@/lib/utils";
import { AchievementIcon } from "./achievement-icon";

/** A trophy that somebody holds. */
export type HeldTrophy = { code: string; tier: number };

export type AchievementRowProps = {
  achievements: HeldTrophy[];
  max?: number;
  className?: string;
};

/** The best trophies of a clipper, highest tier first. */
export function AchievementRow({ achievements, max = 5, className }: AchievementRowProps) {
  const ordered = achievements
    .flatMap((one) => (isTrophy(one.code) && one.tier >= 0 ? [{ ...one, code: one.code }] : []))
    .sort((a, b) => b.tier - a.tier || TROPHY_CODES.indexOf(a.code) - TROPHY_CODES.indexOf(b.code));
  if (!ordered.length) return null;
  const visible = ordered.slice(0, Math.max(0, max));
  const extra = ordered.slice(visible.length);
  return (
    <span role="group" aria-label="Achievements" className={cn("inline-flex items-center gap-1", className)}>
      {visible.map(({ code, tier }) => <AchievementIcon key={code} code={code} tier={tier} className="size-8" />)}
      {extra.length > 0 && (
        <span className="px-1 text-xs font-semibold text-muted"
          title={extra.map(({ code, tier }) => `${CATALOGUE[code].title} · ${TIERS[tier].name}`).join(", ")}>
          +{extra.length}
        </span>
      )}
    </span>
  );
}

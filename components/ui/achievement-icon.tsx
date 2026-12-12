import Image from "next/image";
import { CATALOGUE, iconPath, isTrophy, needsFrame, TIERS } from "@/lib/achievements/catalogue";
import { cn } from "@/lib/utils";

export type AchievementIconProps = {
  code: string;
  /** 0 Comun to 5 Exclusiv. Below 0: not unlocked yet. */
  tier: number;
  /** The 512 px drawing. Use it above 128 px on the screen. */
  large?: boolean;
  /** No tooltip and no name for screen readers, when the text is right next to it. */
  plain?: boolean;
  className?: string;
};

/** One trophy at one tier. Always static: the animated one is TrophyArt. */
export function AchievementIcon({ code, tier, large = false, plain = false, className }: AchievementIconProps) {
  if (!isTrophy(code)) return null;
  const { title, indicator } = CATALOGUE[code];
  const held = tier >= 0;
  const size = large ? 512 : 128;
  const framed = needsFrame(code, tier);
  const art = (
    <Image src={iconPath(code, tier, !large)} alt="" width={size} height={size} draggable={false} style={framed ? { padding: "8%" } : undefined}
      className={cn("size-full object-contain", !held && "opacity-40 grayscale")} />
  );
  const frame = framed
    ? { boxShadow: `inset 0 0 0 2px ${TIERS[tier].color}`, borderRadius: "22%" } : undefined;
  if (plain) return <span aria-hidden style={frame} className={cn("inline-flex size-10 shrink-0", className)}>{art}</span>;
  const label = `${title} · ${held ? TIERS[tier].name : "Blocat"}`;
  return (
    <span role="img" aria-label={`${label}. ${indicator}`} tabIndex={0}
      className={cn("group/award relative inline-flex size-10 shrink-0 outline-offset-4", className)} style={frame}>
      {art}
      <span aria-hidden className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden w-44 -translate-x-1/2 rounded-xl border border-border bg-bg px-3 py-2 text-center text-xs leading-normal font-normal whitespace-normal text-text shadow-xl group-hover/award:block group-focus/award:block">
        <strong className="block">{label}</strong>{indicator}
      </span>
    </span>
  );
}

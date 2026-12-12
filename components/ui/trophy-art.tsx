"use client";

import { motion, useReducedMotion } from "motion/react";
import { EPIC, iconPath, TIERS, type TrophyCode } from "@/lib/achievements/catalogue";
import { TROPHY_TAP, TROPHY_UNLOCK, trophyGlow, trophyHalo, trophyHue, trophyLayer, trophySpark, trophySplit,
  trophySweep, trophyWave } from "@/lib/motion/presets";
import { cn } from "@/lib/utils";
import { AchievementIcon } from "./achievement-icon";

const SPARKS = 8;

type TrophyArtProps = {
  code: TrophyCode;
  tier: number;
  /** A new number plays the effect of the tier once. 0 stays still. */
  play: number;
  /** The long version, for the moment when the tier is reached. */
  unlock?: boolean;
  className?: string;
};

/**
 * The large icon. Epic, Legendar and Exclusiv move over the still drawing (shared PRD, section
 * 26.3): a violet wave, a ray with sparks, colours that split. The first three tiers never do.
 */
export function TrophyArt({ code, tier, play, unlock = false, className }: TrophyArtProps) {
  const reduced = useReducedMotion();
  const moves = tier >= EPIC && play > 0 && !reduced;
  const time = unlock ? TROPHY_UNLOCK : TROPHY_TAP;
  const image = `url(${iconPath(code, tier)})`;
  const mask = { maskImage: image, maskSize: "contain", maskRepeat: "no-repeat", maskPosition: "center" };
  const art = { backgroundImage: image, backgroundSize: "contain", backgroundRepeat: "no-repeat", backgroundPosition: "center" };
  const layer = "pointer-events-none absolute inset-0";
  return (
    <motion.span key={play} aria-hidden initial="hidden" animate={moves ? "show" : "hidden"} variants={trophyLayer}
      className={cn("relative inline-flex size-40 shrink-0", className)}>
      {moves && tier === 3 && [0, 1].map((index) => (
        <motion.span key={index} variants={trophyWave} custom={{ ...time, index }} className={layer}
          style={{ ...mask, backgroundColor: TIERS[3].color }} />
      ))}
      {moves && tier === 5 && (
        <motion.span variants={trophyHalo} custom={time} className={cn(layer, "-inset-[12%] rounded-full blur-2xl")}
          style={{ background: "conic-gradient(#ff5c8a, #ffd166, #7dffb2, #5cc8ff, #b18cff, #ff5c8a)" }} />
      )}
      <motion.span className="relative flex size-full" variants={tier === 5 ? trophyHue : trophyGlow}
        custom={{ ...time, strong: tier === 3 }}>
        <AchievementIcon code={code} tier={tier} large plain className="size-full" />
      </motion.span>
      {moves && tier === 5 && [[-1, "#ff3d7f"], [1, "#3dc8ff"]].map(([side, color]) => (
        <motion.span key={color} variants={trophySplit} custom={{ ...time, side }} className={cn(layer, "mix-blend-screen")}
          style={{ ...art, backgroundColor: "transparent", filter: `drop-shadow(0 0 6px ${color})` }} />
      ))}
      {moves && tier === 4 && (
        <>
          <span className={cn(layer, "overflow-hidden")} style={mask}>
            <motion.span variants={trophySweep} custom={time} className="absolute inset-y-0 left-0 w-1/2"
              style={{ background: "linear-gradient(100deg, transparent, rgb(255 255 255 / 0.95), transparent)" }} />
          </span>
          {Array.from({ length: SPARKS }, (_, index) => (
            <motion.span key={index} variants={trophySpark} custom={{ ...time, index, count: SPARKS }}
              className="pointer-events-none absolute top-1/2 left-1/2 size-1.5 rounded-full"
              style={{ backgroundColor: TIERS[4].color, boxShadow: `0 0 10px ${TIERS[4].color}` }} />
          ))}
        </>
      )}
    </motion.span>
  );
}

"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { TrophyArt } from "@/components/ui/trophy-art";
import { CATALOGUE, EPIC, TIERS } from "@/lib/achievements/catalogue";
import { achievementOverlay, celebrate, pageFade, trophyCard } from "@/lib/motion/presets";
import type { Reward } from "./use-rewards";

type UnlockProps = { reward: Extract<Reward, { kind: "achievement" }>; onClose: () => void };

const PRISM = ["#ff8fb8", "#ffe08a", "#8affc1", "#7ad0ff", "#c3a2ff"];

/** One trophy fills the screen. A tap anywhere closes it, the queue closes it after 2.5 seconds. */
export function Unlock({ reward: { code, tier, previous, share }, onClose }: UnlockProps) {
  const reduced = useReducedMotion();
  const { title, indicator, thresholds } = CATALOGUE[code];
  const { key: tierKey, name, color } = TIERS[tier];
  useEffect(() => {
    // The higher the tier, the bigger the moment.
    const own = getComputedStyle(document.documentElement).getPropertyValue(`--color-tier-${tierKey}`).trim();
    void celebrate({ colors: tier === 5 ? PRISM : [own || "#c6ff3d", "#f5f5f7"], amount: tier < EPIC ? 24 : 40 + tier * 20 });
    navigator.vibrate?.(tier < EPIC ? 30 : [40, 40, 80]);
    const press = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [tier, tierKey, onClose]);

  const percent = share === null ? null : Math.max(1, Math.round(share * 100));
  return createPortal(
    <motion.div initial="hidden" animate="show" exit="exit" variants={reduced ? pageFade : achievementOverlay}
      onClick={onClose} className="fixed inset-0 z-50 grid place-items-center bg-bg/90 p-6 [perspective:1200px]">
      <motion.div role="status" variants={reduced ? pageFade : trophyCard} style={{ borderColor: color }}
        className="flex w-full max-w-sm flex-col items-center gap-3 rounded-card border-2 bg-surface px-6 pt-8 pb-6 text-center">
        <p className="text-sm text-muted">{previous >= 0 ? `De la ${TIERS[previous].name} la ${name}` : "Achievement deblocat"}</p>
        <TrophyArt code={code} tier={tier} play={1} unlock className="size-52" />
        <p className="text-3xl font-bold">{title}</p>
        <p className="text-lg font-semibold" style={{ color }}>{name}</p>
        <p className="text-sm text-muted">
          {indicator} · {thresholds[tier].toLocaleString("ro-RO")}
          {percent !== null && <span className="mt-1 block text-text">Deținut de {percent}% dintre clipperi</span>}
        </p>
        <Button asChild variant="secondary" className="mt-2"><Link href="/panou/profil">Vezi profilul</Link></Button>
      </motion.div>
    </motion.div>, document.body);
}

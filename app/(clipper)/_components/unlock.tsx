"use client";

import { Check } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog } from "radix-ui";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { LevelRing } from "@/components/ui/level-ring";
import { TrophyArt } from "@/components/ui/trophy-art";
import { CATALOGUE, EPIC, TIERS } from "@/lib/achievements/catalogue";
import { achievementOverlay, celebrate, levelCard, list, listItem, pageFade, trophyCard } from "@/lib/motion/presets";
import { levelName, levels } from "@/lib/points/rules";
import type { Reward } from "./use-rewards";

const PRISM = ["#ff8fb8", "#ffe08a", "#8affc1", "#7ad0ff", "#c3a2ff"];
/** The old level stays this long on the screen. */
const FRAME_MS = 450;
const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#c6ff3d";

type MomentProps = { color: string; turn?: boolean; onClose: () => void; /** Only when more of them wait. */ onSkipAll?: () => void; children: ReactNode };

/** One reward fills the screen, above any other dialog. A tap anywhere closes it. */
function Moment({ color, turn = false, onClose, onSkipAll, children }: MomentProps) {
  // The leaderboard has its own header. Closing there would start the next reward, and the
  // profile that opens would take it away. It plays on the profile instead.
  const leaving = usePathname().startsWith("/clasament/");
  const reduced = useReducedMotion();
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal forceMount>
        <Dialog.Content forceMount asChild aria-describedby={undefined}>
          <motion.div initial="hidden" animate="show" exit="exit" variants={reduced ? pageFade : achievementOverlay}
            onClick={onClose} className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-bg/90 p-6 outline-none [perspective:1200px]">
            <motion.div variants={reduced ? pageFade : turn ? trophyCard : levelCard} style={{ borderColor: color }}
              className="flex w-full max-w-sm flex-col items-center gap-3 rounded-card border-2 bg-surface px-6 pt-8 pb-6 text-center">
              {children}
              <div className="mt-2 flex flex-wrap justify-center gap-2">
                <Button asChild variant="secondary"><Link href="/panou/profil"
                  onClick={(event) => { if (leaving) event.stopPropagation(); }}>Vezi profilul</Link></Button>
                {onSkipAll && (
                  <Button variant="ghost" onClick={(event) => { event.stopPropagation(); onSkipAll(); }}>Sari peste toate</Button>
                )}
              </div>
            </motion.div>
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type UnlockProps<K extends Reward["kind"]> = { reward: Extract<Reward, { kind: K }>; onClose: () => void; onSkipAll?: () => void };

export function Unlock({ reward: { code, tier, previous, share }, ...moment }: UnlockProps<"achievement">) {
  const { title, indicator, thresholds } = CATALOGUE[code];
  const { key: tierKey, name, color } = TIERS[tier];
  useEffect(() => {
    // The higher the tier, the bigger the moment.
    void celebrate({ colors: tier === 5 ? PRISM : [token(`--color-tier-${tierKey}`), "#f5f5f7"], amount: tier < EPIC ? 24 : 40 + tier * 20 });
    navigator.vibrate?.(tier < EPIC ? 30 : [40, 40, 80]);
  }, [tier, tierKey]);
  const percent = share === null ? null : Math.max(1, Math.round(share * 100));
  return (
    <Moment turn color={color} {...moment}>
      <p className="text-sm text-muted">{previous >= 0 ? `De la ${TIERS[previous].name} la ${name}` : "Achievement deblocat"}</p>
      <TrophyArt code={code} tier={tier} play={1} unlock className="size-52" />
      <Dialog.Title className="text-3xl font-bold">{title}</Dialog.Title>
      <p className="text-lg font-semibold" style={{ color }}>{name}</p>
      <p className="text-sm text-muted">
        {indicator} · {thresholds[tier].toLocaleString("ro-RO")}
        {percent !== null && <span className="mt-1 block text-text">Deținut de {percent}% dintre clipperi</span>}
      </p>
    </Moment>
  );
}

export function LevelUp({ reward: { level, gifts }, name, ...moment }: UnlockProps<"level"> & { name: string }) {
  const color = `--color-level-${level.toLowerCase()}`;
  const reduced = useReducedMotion();
  // The frame starts in the colour of the old level and turns into the new one.
  const old = levels[levels.findIndex((one) => one.name === level) - 1]?.name ?? level;
  const [turned, setTurned] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setTurned(true), FRAME_MS);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    void celebrate({ colors: [token(color), "#c6ff3d", "#f5f5f7"] });
    navigator.vibrate?.([40, 40, 80]);
  }, [color]);
  return (
    <Moment color={`var(${color})`} {...moment}>
      <p className="text-sm text-muted">Nivel nou</p>
      <LevelRing name={name} level={turned || reduced ? level : old} percent={100} className="size-40" />
      <Dialog.Title className="text-4xl font-bold" style={{ color: `var(${color})` }}>{levelName(level)}</Dialog.Title>
      <motion.ul variants={list} className="space-y-1 text-sm">
        {[...(level === "Aur" ? ["+2 clipuri pe zi în fiecare campanie"] : []), ...gifts.map((gift) => "Poți cere: " + gift)]
          .map((line) => (
            <motion.li key={line} variants={reduced ? pageFade : listItem} className="flex items-center justify-center gap-2">
              <Check aria-hidden className="size-4 shrink-0 text-ok" /> {line}
            </motion.li>
          ))}
      </motion.ul>
    </Moment>
  );
}

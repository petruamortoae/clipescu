"use client";

import { Check } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { CATEGORIES, TIERS, type Category } from "@/lib/achievements/catalogue";
import type { Trophy } from "@/lib/achievements/collection";
import { verdictRejected } from "@/lib/motion/presets";
import { cn } from "@/lib/utils";
import { AchievementIcon } from "./achievement-icon";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./dialog";
import { Progress } from "./progress";
import { TrophyArt } from "./trophy-art";

const number = new Intl.NumberFormat("ro-RO");
const day = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Bucharest" });
const shortDay = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short", timeZone: "Europe/Bucharest" });
/** On a wide screen the five groups fill two rows of seven. */
const GROUPS: { category: Category; span: string; columns: string }[] = [
  { category: "creativitate", span: "lg:col-span-3", columns: "lg:grid-cols-3" },
  { category: "speciale", span: "lg:col-span-4", columns: "lg:grid-cols-4" },
  { category: "competitie", span: "lg:col-span-3", columns: "lg:grid-cols-3" },
  { category: "loialitate", span: "lg:col-span-3", columns: "lg:grid-cols-3" },
  { category: "public", span: "lg:col-span-1", columns: "lg:grid-cols-1" },
];

const share = (value: number) => Math.max(1, Math.round(value * 100)) + "%";

/** Section 26.5: the 14 slots of a clipper, by category. A tap opens the six tiers. */
export function AchievementGrid({ trophies }: { trophies: Trophy[] }) {
  return (
    <div className="grid gap-x-3 gap-y-8 lg:grid-cols-7">
      {GROUPS.map(({ category, span, columns }) => (
        <section key={category} className={cn("flex min-w-0 flex-col gap-3", span)}>
          <h3 className="text-sm font-semibold text-muted">{CATEGORIES[category]}</h3>
          <ul className={cn("grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4", columns)}>
            {trophies.filter((one) => one.category === category).map((trophy) => (
              <li key={trophy.code} className="flex min-w-0"><Slot trophy={trophy} /></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Slot({ trophy }: { trophy: Trophy }) {
  const { code, title, indicator, tier, value, thresholds, dates, eligible, entry } = trophy;
  const held = tier >= 0;
  const goal = tier < 5 ? thresholds[tier + 1] : null;
  return (
    <Dialog>
      <DialogTrigger style={held ? { borderColor: `color-mix(in srgb, ${TIERS[tier].color} 45%, transparent)` } : undefined}
        className={cn("pointer-light relative flex w-full min-w-0 flex-col items-center gap-2 rounded-card border border-border bg-surface px-3 py-4 text-center", held && "shine")}>
        {eligible
          ? <AchievementIcon code={code} tier={tier} plain className="z-1 size-20" />
          : <span aria-hidden className="grid size-20 place-items-center rounded-full border-2 border-dashed border-border text-4xl font-bold text-muted">?</span>}
        <strong className={cn("text-sm leading-tight wrap-anywhere", !held && "text-muted")}>{title}</strong>
        {!eligible ? <span className="text-xs leading-snug text-muted">{entry}</span> : (
          <>
            <span className={cn("text-xs font-semibold", !held && "text-muted")} style={held ? { color: TIERS[tier].color } : undefined}>
              {held ? TIERS[tier].name : "Blocat"}
              {dates[tier] && <time dateTime={dates[tier]} className="font-normal text-muted"> · {shortDay.format(new Date(dates[tier]))}</time>}
            </span>
            <span className="line-clamp-3 text-xs leading-snug text-muted">{indicator}</span>
            <span className="mt-auto flex w-full flex-col gap-1 pt-1">
              {goal && <Progress value={(value / goal) * 100} aria-label={`Progres spre ${TIERS[tier + 1].name}`} className="h-1.5" />}
              <span className="text-xs text-muted tabular-nums">
                {goal ? `${number.format(value)} din ${number.format(goal)} pentru ${TIERS[tier + 1].name}` : "Treapta maximă"}
              </span>
            </span>
          </>
        )}
      </DialogTrigger>
      <DialogContent><Sheet trophy={trophy} /></DialogContent>
    </Dialog>
  );
}

function Sheet({ trophy }: { trophy: Trophy }) {
  const { code, title, indicator, tier, value, thresholds, dates, eligible, entry, rarity } = trophy;
  // Plays once as the sheet opens, then on every tap.
  const [play, setPlay] = useState(1);
  const held = tier >= 0;
  const reduced = useReducedMotion();
  const goal = tier < 5 ? thresholds[tier + 1] : null;
  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-2xl">{title}</DialogTitle>
        <DialogDescription>{indicator.replace(/\.?$/, ".")}</DialogDescription>
      </DialogHeader>
      <div className="flex items-center gap-5">
        <button type="button" aria-label={`Animează ${title}`} onClick={() => setPlay((times) => times + 1)} className="shrink-0 rounded-card">
          {/* Still locked: it shakes and does not play. */}
          <motion.span key={held ? "held" : play} className="block" initial={held || reduced ? false : "hidden"} animate="show"
            variants={held || reduced ? undefined : verdictRejected}>
            <TrophyArt code={code} tier={tier} play={play} className="size-32" />
          </motion.span>
        </button>
        <div className="min-w-0 space-y-1">
          <p className={cn("text-xl font-bold", !held && "text-muted")} style={held ? { color: TIERS[tier].color } : undefined}>
            {held ? TIERS[tier].name : "Blocat"}
          </p>
          {eligible ? (
            <p className="tabular-nums">
              Progres: {number.format(value)}
              {goal && <span className="block text-sm text-muted">Încă {number.format(goal - value)} până la {TIERS[tier + 1].name}</span>}
            </p>
          ) : <p className="text-muted">{entry}</p>}
          {held && <p className="text-sm text-muted">Deținut de {share(rarity[tier])} dintre clipperi</p>}
        </div>
      </div>
      <ol className="divide-y divide-border border-t border-border">
        {TIERS.map(({ name, color }, index) => {
          const reached = index <= tier;
          return (
            <li key={name} className="flex items-center gap-3 py-2">
              <AchievementIcon code={code} tier={index} plain className={cn("size-11", !reached && "opacity-35 grayscale")} />
              <span className="min-w-0 flex-1">
                <span className={cn("block font-semibold", !reached && "text-muted")} style={reached ? { color } : undefined}>{name}</span>
                {dates[index] && <time dateTime={dates[index]} className="block text-xs text-muted">{day.format(new Date(dates[index]))}</time>}
              </span>
              <span className={cn("tabular-nums", !reached && "text-muted")}>{number.format(thresholds[index])}</span>
              {reached ? <Check aria-label="Atinsă" className="size-5 text-ok" /> : <span className="size-5" />}
            </li>
          );
        })}
      </ol>
    </>
  );
}

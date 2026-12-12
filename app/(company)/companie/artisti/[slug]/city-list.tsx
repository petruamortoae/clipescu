"use client";

import { motion } from "motion/react";
import type { CityAudience } from "@/lib/analytics/aggregate";
import { joinCities } from "@/lib/analytics/cities";
import { countOf, percent } from "@/lib/analytics/labels";
import { list, listItem } from "@/lib/motion/presets";
import { cn } from "@/lib/utils";

type CityListProps = { artist: string; cities: CityAudience[] };

/** Block "Harta publicului" without the map: the sentence and the ranked cities. */
export function CityList({ artist, cities }: CityListProps) {
  const top = cities.slice(0, 3);
  const best = cities[0].share;
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
      <p className="text-3xl leading-tight font-bold text-balance">
        {percent(top.reduce((sum, { share }) => sum + share, 0))} din publicul {artist} este în{" "}
        {joinCities(top.map(({ city }) => city))}.
      </p>
      <motion.ol
        variants={list}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true }}
        className="flex flex-col gap-4"
      >
        {cities.map(({ rank, city, viewers, share }) => (
          <motion.li key={city} variants={listItem} className="grid grid-cols-[2rem_1fr] gap-x-2 gap-y-1.5">
            <span className={cn("font-bold tabular-nums", rank <= 3 ? "text-primary" : "text-muted")}>
              {rank}
            </span>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="font-medium">{city}</span>
              <span className="text-sm text-muted tabular-nums">
                {countOf(viewers, "vizualizări")}
                <span className="ml-3 text-base font-medium text-text">{percent(share)}</span>
              </span>
            </div>
            <div aria-hidden className="col-start-2 h-2 overflow-hidden rounded-pill bg-border">
              <div
                className={cn("h-full rounded-pill", rank <= 3 ? "bg-primary" : "bg-accent")}
                style={{ width: `${(share / best) * 100}%` }}
              />
            </div>
          </motion.li>
        ))}
      </motion.ol>
    </div>
  );
}

"use client";

import { motion } from "motion/react";
import type { CityAudience } from "@/lib/analytics/aggregate";
import { joinCities } from "@/lib/analytics/cities";
import { countOf, percent } from "@/lib/analytics/labels";
import { list, listItem } from "@/lib/motion/presets";
import { cn } from "@/lib/utils";
import { CityMap, cityTone } from "./city-map";

type CityListProps = { artist: string; cities: CityAudience[] };

/** Block "Harta publicului": the sentence, the map and the ranked cities. */
export function CityList({ artist, cities }: CityListProps) {
  const top = cities.slice(0, 3);
  const best = cities[0].share;
  return (
    <div className="grid items-center gap-x-10 gap-y-6 lg:grid-cols-[1.4fr_1fr]">
      <p className="text-3xl leading-tight font-bold text-balance lg:col-span-2">
        {percent(top.reduce((sum, { share }) => sum + share, 0))} din publicul {artist} este în{" "}
        {joinCities(top.map(({ city }) => city))}.
      </p>
      <CityMap cities={cities} />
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
                className="h-full rounded-pill bg-primary"
                // The same tone as the city's circle on the map.
                style={{ width: `${(share / best) * 100}%`, opacity: cityTone(share, best) }}
              />
            </div>
          </motion.li>
        ))}
      </motion.ol>
    </div>
  );
}

"use client";

import { motion } from "motion/react";
import { useRef, useState, type ComponentProps, type ReactNode } from "react";
import { ComposableMap, Geographies, Geography, useMapContext } from "react-simple-maps";
import type { CityAudience } from "@/lib/analytics/aggregate";
import { CITIES } from "@/lib/analytics/cities";
import { countOf, percent } from "@/lib/analytics/labels";
import { list, listItem } from "@/lib/motion/presets";
import romania from "@/public/geo/romania.json";

const WIDTH = 600;
const HEIGHT = 430;
const PROJECTION = { center: [24.97, 46] as [number, number], scale: 3300 };
const OUTLINE = romania as ComponentProps<typeof Geographies>["geography"];
/** Radius of the biggest city. Near cities, like Ploiești, still show next to it. */
const MAX_RADIUS = 34;
/** Smaller circles are hard to tap, so each one gets a bigger invisible target. */
const MIN_TARGET = 24;
const LABELS = 3;

/** Colour by share: the more of the audience, the stronger the lime. */
export const cityTone = (share: number, best: number) => 0.35 + 0.6 * (share / best);

/** x and y in percent of the map, so they also fit after the phone is turned. */
type Open = { city: string; x: number; y: number };

/** One circle per city, its area in proportion to the estimated viewers. */
export function CityMap({ cities }: { cities: CityAudience[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<Open | null>(null);
  const detail = cities.find(({ city }) => city === open?.city);
  const [{ viewers: most, share: best }] = cities;

  function show(city: string, circle: Element) {
    const frame = box.current!.getBoundingClientRect();
    const spot = circle.getBoundingClientRect();
    setOpen({
      city,
      x: (100 * (spot.left + spot.width / 2 - frame.left)) / frame.width,
      y: (100 * (spot.top - frame.top)) / frame.height,
    });
  }

  return (
    <motion.div
      ref={box}
      variants={list}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true }}
      className="relative"
    >
      <ComposableMap
        width={WIDTH}
        height={HEIGHT}
        projection="geoMercator"
        projectionConfig={PROJECTION}
        role="group"
        aria-label="Harta României cu orașele publicului"
        className="h-auto w-full"
      >
        <Geographies geography={OUTLINE}>
          {({ geographies }) =>
            geographies.map((geography) => (
              <Geography
                key={geography.rsmKey}
                geography={geography}
                tabIndex={-1}
                aria-hidden
                className="pointer-events-none fill-surface stroke-muted/40 outline-none"
                strokeWidth={2}
              />
            ))
          }
        </Geographies>
        {/* Biggest first, so a small city is never under a big one. */}
        {cities.map(({ rank, city, viewers, share }) => {
          const place = CITIES.find(({ name }) => name === city);
          if (!place) return null;
          const radius = MAX_RADIUS * Math.sqrt(viewers / most);
          return (
            <Spot key={city} lng={place.lng} lat={place.lat}>
              <motion.g variants={listItem}>
                <g
                  role="img"
                  tabIndex={0}
                  aria-label={`${city}: ${countOf(viewers, "vizualizări")}, ${percent(share)} din public`}
                  className="group cursor-pointer outline-none"
                  onPointerEnter={(event) => show(city, event.currentTarget.firstElementChild!)}
                  onPointerLeave={(event) => {
                    // A finger leaves as soon as it lifts: there the tap keeps it open.
                    if (event.pointerType !== "touch") setOpen(null);
                  }}
                  // The touch became a scroll.
                  onPointerCancel={() => setOpen(null)}
                  onFocus={(event) => show(city, event.currentTarget.firstElementChild!)}
                  onBlur={() => setOpen(null)}
                >
                  <circle
                    r={radius}
                    fillOpacity={cityTone(share, best)}
                    strokeWidth={2}
                    className="fill-primary stroke-bg group-hover:stroke-text group-focus-visible:stroke-text"
                  />
                  <circle r={Math.max(radius, MIN_TARGET)} fill="transparent" />
                </g>
                {rank <= LABELS && (
                  <text
                    y={radius + 20}
                    textAnchor="middle"
                    aria-hidden
                    className="pointer-events-none fill-text text-[19px] font-medium"
                  >
                    {city}
                  </text>
                )}
              </motion.g>
            </Spot>
          );
        })}
      </ComposableMap>
      {open && detail && (
        <div
          aria-hidden
          className="pointer-events-none absolute z-10 w-52 -translate-x-1/2 -translate-y-full rounded-xl border border-border bg-bg px-3 py-2 text-center text-sm shadow-lg"
          style={{ left: `clamp(6.5rem, ${open.x}%, calc(100% - 6.5rem))`, top: `calc(${open.y}% - 8px)` }}
        >
          <p className="font-bold">{detail.city}</p>
          <p className="text-muted tabular-nums">
            {countOf(detail.viewers, "vizualizări")}, {percent(detail.share)}
          </p>
        </div>
      )}
    </motion.div>
  );
}

/**
 * Like Marker from react-simple-maps, in whole units: the last decimals differ between
 * the server and the browser, and React reports that as a hydration error.
 */
function Spot({ lng, lat, children }: { lng: number; lat: number; children: ReactNode }) {
  const { projection } = useMapContext();
  const [x, y] = projection([lng, lat])!.map(Math.round);
  return <g transform={`translate(${x}, ${y})`}>{children}</g>;
}

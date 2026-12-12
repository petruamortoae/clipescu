"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { CountUp } from "@/components/ui/count-up";
import { rankRow } from "@/lib/motion/presets";
import type { Entry } from "@/lib/sim/compare";
import { useRanking } from "@/lib/sim/ranking";

const NOBODY: Entry[] = [];

/** The top 10 of a campaign next to the simulator, with the growth since the page opened. */
export function LiveTable({ campaignId }: { campaignId: string }) {
  const { entries, previous, connected } = useRanking(campaignId, NOBODY);
  const reduced = useReducedMotion();
  const [start, setStart] = useState<Map<string, number>>();
  if (!start && entries.length) setStart(new Map(entries.map((row) => [row.clipper_id, row.verified_views])));

  return (
    <div className="space-y-3">
      <Badge variant={connected ? "ok" : "neutral"}>{connected ? "În direct" : "Se conectează…"}</Badge>
      {entries.length === 0 ? (
        <p className="text-muted">{connected ? "Niciun clip în campania asta." : "Se încarcă clasamentul…"}</p>
      ) : (
        <ol aria-label="Clasamentul live" className="divide-y divide-border border-y border-border tabular-nums">
          {entries.slice(0, 10).map((row, i) => {
            const growth = row.verified_views - (start?.get(row.clipper_id) ?? 0);
            return (
              <motion.li key={row.clipper_id} {...rankRow(i, previous[i] !== row.clipper_id, reduced)}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                <span className={"w-6 shrink-0 " + (i < 3 ? "font-bold text-primary" : "text-muted")}>{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{row.display_name}</span>
                <span className="w-24 shrink-0 text-right text-sm text-ok">
                  {growth > 0 && `+${growth.toLocaleString("ro-RO")}`}
                </span>
                <span className="shrink-0 text-right text-sm text-muted max-sm:w-full max-sm:pl-10 max-sm:text-left sm:w-40">
                  <CountUp value={row.verified_views} /> vizualizări
                </span>
                <strong className="w-28 shrink-0 text-right"><CountUp value={row.points} /> pct.</strong>
              </motion.li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

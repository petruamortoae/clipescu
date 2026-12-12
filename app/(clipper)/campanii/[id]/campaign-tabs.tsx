"use client";

import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Trophy } from "lucide-react";
import { AchievementRow } from "@/components/ui/achievement-row";
import { CountUp } from "@/components/ui/count-up";
import { MAX_ANIMATED_ITEMS, rankRow } from "@/lib/motion/presets";
import { useRankToast } from "@/lib/sim/rank-toast";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { quantity } from "../campaign-card";
import type { Campaign, CampaignDetails } from "../data";
import { Clips } from "./clips";
import { MyClips } from "./my-clips";
import { Rules } from "./rules";

const tabs = [
  ["clips", "Clipuri"], ["rules", "Reguli"], ["ranking", "Clasament"], ["mine", "Clipurile mele"],
] as const;

const number = new Intl.NumberFormat("ro-RO");

export function Standings({ rows }: { rows: CampaignDetails["standings"] }) {
  const reduced = useReducedMotion();
  const order = rows.map((row) => row.clipper_id);
  const [positions, setPositions] = useState({ current: order, previous: order });
  if (positions.current.join() !== order.join()) {
    setPositions({ current: order, previous: positions.current });
  }
  if (!rows.length) return <EmptyState icon={Trophy} title="Clasamentul va apărea după primele rezultate." />;
  return (
    <ol className="divide-y divide-border rounded-2xl border border-border bg-surface">
      {rows.map((row, index) => (
        <motion.li key={row.clipper_id} className="flex items-center gap-3 p-4 tabular-nums"
          {...rankRow(index, positions.previous[index] !== row.clipper_id, reduced)}>
          <span className="w-6 shrink-0 text-muted">{row.final_rank ?? index + 1}.</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link className="wrap-anywhere font-semibold hover:text-primary" href={"/clipper/" + row.clipper_id}>
                {row.display_name}
              </Link>
              <AchievementRow achievements={row.achievements} max={3} />
            </div>
            <p className="text-sm text-muted">{row.level === "Platina" ? "Platină" : row.level} · {quantity(row.verified_views, "vizualizare verificată", "vizualizări verificate")}</p>
          </div>
          <strong className="text-primary">{index < MAX_ANIMATED_ITEMS ? <CountUp value={row.points} /> : number.format(row.points)} pct.</strong>
        </motion.li>
      ))}
    </ol>
  );
}

export function CampaignTabs({ campaign, details, demo }: { campaign: Campaign; details: CampaignDetails; demo: boolean }) {
  useRankToast(details.standings, details.clipperId);
  return (
    <Tabs defaultValue="clips" className="min-w-0">
      <TabsList className="gap-0 sm:gap-1">
        {tabs.map(([value, name]) => (
          <TabsTrigger key={value} value={value} className="px-2 text-[13px] sm:px-4 sm:text-sm">
            {name}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="clips">
        <Clips campaignId={campaign.id} details={details} original={campaign.allows_original} />
      </TabsContent>
      <TabsContent value="rules"><Rules campaign={campaign} /></TabsContent>
      <TabsContent value="ranking"><Standings rows={details.standings} /></TabsContent>
      <TabsContent value="mine"><MyClips campaign={campaign} details={details} demo={demo} /></TabsContent>
    </Tabs>
  );
}

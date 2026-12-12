"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ArrowUpRight, Trophy } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { AchievementRow } from "@/components/ui/achievement-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CountUp } from "@/components/ui/count-up";
import { EmptyState } from "@/components/ui/empty-state";
import { rankRow } from "@/lib/motion/presets";
import { useRanking } from "@/lib/sim/ranking";
import type { Landing } from "./data";

export function LiveNumbers({ numbers }: Pick<Landing, "numbers">) {
  const router = useRouter();
  useEffect(() => {
    // Reconcile public totals and the catalog together, not for each Realtime row.
    const refresh = () => { if (!document.hidden) router.refresh(); };
    const timer = window.setInterval(refresh, 20000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  const metrics = [
    { label: "Campanii active", value: numbers.active },
    { label: "Clipperi", value: numbers.clippers },
    { label: "Vizualizări verificate", value: numbers.views },
  ];
  return (
    <section aria-label="Clipescu în cifre" className="bg-primary text-on-primary">
      <dl className="mx-auto grid max-w-7xl grid-cols-[3fr_3fr_5fr] divide-x divide-on-primary/25 px-2 py-6 sm:grid-cols-3 sm:px-8 sm:py-9">
        {metrics.map(({ label, value }) => (
          <div className="flex min-w-0 flex-col-reverse justify-end gap-1 px-1 text-center" key={label}>
            <dt className="text-xs leading-tight font-medium text-balance sm:text-base">{label}</dt>
            <dd className="text-[clamp(1.05rem,4.6vw,4rem)] leading-none font-extrabold tracking-tight tabular-nums wrap-anywhere">
              {value === null ? <span aria-label="Date indisponibile">—</span> : <CountUp value={value} />}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

type PreviewProps = Pick<Landing, "initial" | "awards"> & {
  campaign: Pick<NonNullable<Landing["featured"]>, "id" | "title" | "code">;
};

export function TopFive({ campaign, initial, awards }: PreviewProps) {
  const { entries, connected, previous } = useRanking(campaign.id, initial ?? []);
  const reduced = useReducedMotion();
  const rankingUrl = "/clasament/" + encodeURIComponent(campaign.code);

  return (
    <section aria-labelledby="top-five" className="grid items-start gap-8 border-t border-border py-16 lg:grid-cols-[2fr_3fr] lg:gap-16 lg:py-24">
      <div className="space-y-5">
        <Badge variant={connected ? "ok" : "neutral"}>
          <span aria-hidden className="size-1.5 rounded-full bg-current" />
          {connected ? "În direct" : "Actualizare periodică"}
        </Badge>
        <h2 id="top-five" className="text-4xl leading-none font-bold tracking-tight sm:text-6xl">
          Top 5 clipperi
        </h2>
        <p className="text-xl text-muted wrap-anywhere">{campaign.title}</p>
        <Button asChild variant="secondary">
          <Link href={rankingUrl}>Vezi clasamentul complet <ArrowUpRight aria-hidden /></Link>
        </Button>
      </div>
      {entries.length ? (
        <ol className="divide-y divide-border border-y border-border">
          {entries.slice(0, 5).map((entry, index) => {
            const codes = new Set(awards?.awards.filter((a) => a.clipper_id === entry.clipper_id)
              .map((a) => a.achievement_code));
            return (
              <motion.li key={entry.clipper_id} {...rankRow(index, previous[index] !== entry.clipper_id, reduced)}
                className="flex min-w-0 items-center gap-3 py-4 tabular-nums sm:gap-6">
                <span className={"text-2xl font-bold tracking-tight sm:text-3xl " +
                  (index === 0 ? "text-primary" : "text-muted")}>0{index + 1}</span>
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                  <Link href={"/clipper/" + entry.clipper_id} className="truncate font-semibold hover:text-primary sm:text-lg">
                    {entry.display_name}
                  </Link>
                  <AchievementRow achievements={awards?.catalog.filter((a) => codes.has(a.code)) ?? []} max={3} />
                </div>
                <strong className="shrink-0 text-primary sm:text-xl">
                  <CountUp value={entry.points} /> pct.
                </strong>
              </motion.li>
            );
          })}
        </ol>
      ) : (
        <EmptyState icon={Trophy} title={initial === null && !connected
          ? "Clasamentul se încarcă." : "Primul clip aprobat deschide clasamentul."} />
      )}
    </section>
  );
}

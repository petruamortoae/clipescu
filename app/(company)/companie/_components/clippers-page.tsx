import { Activity, Gauge, Trophy, Users } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import type { ClippersOverview } from "@/lib/analytics/clippers";
import { DemoNote } from "./block";
import { ClippersView } from "./clippers-view";

/** The clippers dashboard of a company and of the group. */
export function ClippersPage({ clippers, campaigns, description }: ClippersOverview & { description: string }) {
  const scored = clippers.flatMap(({ score }) => score ?? []);
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8">
      <PageHeader title="Clipperi" description={description} actions={<DemoNote />} />
      <section aria-label="Pe scurt" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Clipperi" value={clippers.length} icon={Users} />
        <StatTile label="Activi" value={clippers.filter(({ activeThisWeek }) => activeThisWeek).length}
          hint="în ultimele 7 zile" icon={Activity} />
        <StatTile label="Achievements" value={clippers.reduce((sum, { newTiers }) => sum + newTiers, 0)}
          hint="trepte atinse în ultimele 7 zile" icon={Trophy} />
        <StatTile label="Scor superfan" value={scored.length ? scored.reduce((sum, score) => sum + score, 0) / scored.length : "–"}
          decimals={1} hint="în medie" icon={Gauge} />
      </section>
      {clippers.length ? <ClippersView clippers={clippers} campaigns={campaigns} />
        : <EmptyState icon={Users} title="Încă nu s-a înscris nimeni." />}
    </main>
  );
}

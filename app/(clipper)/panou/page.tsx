import Link from "next/link";
import { Activity, LogOut, Plus, Target, Video } from "lucide-react";
import { AchievementRow } from "@/components/ui/achievement-row";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { signOut } from "@/lib/supabase/sign-out";
import { platforms } from "../campanii/[id]/workflow";
import { dashboardData } from "./data";
import { clipInsights, type Insight } from "./insights";
import { ClaimMission, LiveTotals, MissionProgress, StreakFlame } from "./live";

export const metadata = { title: "Panoul meu" };

const percent = new Intl.NumberFormat("ro-RO", { style: "percent", maximumFractionDigits: 2 });
const metrics = [
  ["completion", "Vizionare medie"], ["skips", "Trec mai departe în 3 s"], ["shares", "Distribuiri"],
] as const;

function ClipComparison({ insight, failed }: { insight?: Insight; failed: boolean }) {
  if (!insight) return (
    <p className="px-4 pb-4 text-sm text-muted">
      {failed ? "Comparația nu este disponibilă momentan." :
        "Date insuficiente. Comparația apare când ai statistici și există cel puțin 5 clipuri măsurate în campanie."}
    </p>
  );
  return (
    <details className="group mx-4 mb-4 rounded-xl border border-border bg-bg">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-3 text-sm font-semibold hover:text-primary [&::-webkit-details-marker]:hidden">
        {insight.title}
        <Plus size={16} aria-hidden className="text-primary transition-transform duration-150 group-open:rotate-45 motion-reduce:transition-none" />
      </summary>
      <div className="space-y-3 px-3 pb-3 text-sm">
        <p className="text-xs text-muted">
          {process.env.DEMO_MODE === "true" && <>Date demo · </>}
          Comparație cu mediana campaniei · {insight.count} clipuri
        </p>
        <table className="w-full text-right text-xs tabular-nums sm:text-sm">
          <thead className="text-muted">
            <tr><th scope="col" className="text-left font-normal">Indicator</th>
              <th scope="col" className="px-2 font-normal">Tu</th><th scope="col" className="font-normal">Mediana</th></tr>
          </thead>
          <tbody>
            {metrics.map(([key, title]) => (
              <tr key={key} className="border-t border-border">
                <th scope="row" className="py-2 text-left font-normal">{title}</th>
                <td className="px-2 font-semibold">{percent.format(insight.own[key])}</td>
                <td className="text-muted">{percent.format(insight.benchmark[key])}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="leading-relaxed">{insight.advice}</p>
      </div>
    </details>
  );
}

export default async function ClipperDashboardPage() {
  const { viewer, totals, missions, achievements, clips, events, streak, bonuses } = await dashboardData();
  const insights = await clipInsights(clips).catch(() => null);
  const unlocked = achievements.filter((item) => item.unlocked);
  return (
    <main className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-8 sm:py-12">
      <PageHeader title="Panoul meu" description={viewer.display_name} className="wrap-anywhere"
        actions={<>
          <Button asChild variant="ghost"><Link href="/campanii">Campanii</Link></Button>
          <Button asChild variant="secondary"><Link href="/panou/profil">Profilul meu</Link></Button>
          <Button asChild><Link href="/recompense">Recompense</Link></Button>
          <form action={signOut}>
            <Button type="submit" variant="ghost" size="icon" aria-label="Ieși din cont"><LogOut aria-hidden /></Button>
          </form>
        </>} />
      <LiveTotals id={viewer.id} totals={totals} achievements={achievements} bonuses={bonuses} />
      <StreakFlame streak={streak} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">Misiuni</h2>
        <div className="flex items-center gap-2">
          <AchievementRow achievements={unlocked} />
          <Link className="text-sm text-primary" href="/panou/profil">Achievements · {unlocked.length}/{achievements.length}</Link>
        </div>
      </div>
      {missions.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {missions.map((mission, index) => (
            <li key={mission.id}>
              <Card className="h-full gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted wrap-anywhere">{mission.campaign ?? "Toate campaniile"}</p>
                  <Badge variant={mission.complete ? "ok" : "primary"}>+{mission.reward_points} pct.</Badge>
                </div>
                <h3 className="text-lg font-semibold">{mission.title}</h3>
                <p className="text-sm text-muted">{mission.description}</p>
                <MissionProgress mission={mission} index={index} />
                <ClaimMission mission={mission} />
              </Card>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="Nu ai misiuni active încă." icon={Target}
        description="Intră într-o campanie cu misiuni pentru a câștiga puncte."
        action={<Button asChild><Link href="/campanii">Explorează campaniile</Link></Button>} />}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="min-w-0 space-y-4">
          <h2 className="text-2xl font-bold">Clipurile mele</h2>
          {clips.length ? (
            <ul className="divide-y divide-border rounded-card border border-border bg-surface">
              {clips.map((clip) => (
                <li key={clip.id}>
                  <Link className="flex flex-wrap items-center justify-between gap-3 p-4 hover:text-primary" href={"/campanii/" + clip.campaign_id}>
                    <div className="min-w-0 flex-1 basis-44">
                      <p className="truncate font-medium">{clip.caption || "Clip fără descriere"}</p>
                      <p className="text-sm text-muted wrap-anywhere">{clip.campaign} · {platforms[clip.platform]}</p>
                    </div>
                    <StatusBadge status={clip.status} />
                  </Link>
                  {clip.status === "posted" && <ClipComparison insight={insights?.get(clip.id)} failed={insights === null} />}
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={Video} title="Primul tău clip va apărea aici." description="Încarcă versiunea finală din pagina campaniei." />}
        </section>
        <section className="min-w-0 space-y-4">
          <h2 className="text-2xl font-bold">Puncte recente</h2>
          {events.length ? (
            <ol className="divide-y divide-border rounded-card border border-border bg-surface">
              {events.map((event) => (
                <li key={event.id} className="flex gap-3 p-4">
                  <strong className={event.points > 0 ? "text-primary" : "text-danger"}>
                    {event.points.toLocaleString("ro-RO", { signDisplay: "always" })}
                  </strong>
                  <div className="min-w-0 wrap-anywhere"><p>{event.label}</p><p className="text-sm text-muted">{event.campaign}</p></div>
                </li>
              ))}
            </ol>
          ) : <EmptyState icon={Activity} title="Încă nu ai puncte." description="Un clip aprobat din prima îți aduce 50 de puncte." />}
        </section>
      </div>
    </main>
  );
}

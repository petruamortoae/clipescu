import Link from "next/link";
import { ArrowUpRight, Video } from "lucide-react";
import { AchievementIcon } from "@/components/ui/achievement-icon";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { platforms } from "../campanii/[id]/workflow";
import { profileData } from "./data";

export async function Profile({ publicId }: { publicId?: string }) {
  const { id, name, totals, achievements, clips } = await profileData(publicId);
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toLocaleUpperCase("ro");
  const count = achievements.filter((a) => a.unlocked).length;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-8 sm:py-12">
      <PageHeader title={publicId ? "Profil de clipper" : "Profilul meu"} actions={
        <div className="flex flex-wrap gap-2">
          {!publicId && <Button asChild variant="secondary"><Link href={"/clipper/" + id}>Vezi profilul public</Link></Button>}
          <Button asChild><Link href={publicId ? "/campanii" : "/panou"}>{publicId ? "Campanii" : "Panoul meu"}</Link></Button>
        </div>
      } />
      <Card className="flex-row flex-wrap items-center gap-5">
        <span aria-hidden className="grid size-20 place-items-center rounded-full bg-primary text-3xl font-bold text-on-primary">{initials}</span>
        <div className="min-w-0 flex-1 basis-44 space-y-2">
          <h2 className="text-2xl font-bold wrap-anywhere">{name}</h2>
          <Badge variant="accent">{totals.level.level === "Platina" ? "Platină" : totals.level.level}</Badge>
          <span className="ml-3 text-sm text-muted">{totals.points.toLocaleString("ro-RO")} pct.</span>
        </div>
        <div><p className="text-sm text-muted">Scor superfan</p>
          <strong className="text-3xl tabular-nums">{totals.score.toLocaleString("ro-RO", { maximumFractionDigits: 1 })}</strong>
          <span className="text-muted"> / 100</span>
        </div>
      </Card>
      <section className="space-y-4">
        <h2 className="text-xl font-bold">Achievements <span className="text-sm text-muted">{count} / {achievements.length}</span></h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {achievements.map((a) => (
            <li key={a.code} className="flex min-w-0 flex-col items-center gap-2 rounded-card wrap-anywhere border border-border bg-surface px-2 py-5 text-center">
              <AchievementIcon achievement={a} unlocked={a.unlocked} className="size-16" />
              <strong className={a.unlocked ? "text-text" : "text-muted"}>{a.title}</strong>
              <p className="text-xs text-muted">{a.unlocked && a.date
                ? "Deblocat pe " + new Date(a.date).toLocaleDateString("ro-RO", { timeZone: "Europe/Bucharest" })
                : a.description}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-4">
        <h2 className="text-xl font-bold">Clipuri recente</h2>
        {!clips.length ? <EmptyState icon={Video} title={publicId ? "Încă nu există postări publice." : "Nu ai încă niciun clip."} /> : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {clips.map((clip) => (
              <li key={clip.id}>
                <Card className="h-full">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm text-muted">{platforms[clip.platform]}</span><StatusBadge status={clip.status} />
                  </div>
                  <p className="line-clamp-3 wrap-anywhere">{clip.caption || clip.campaign}</p>
                  <Link className="mt-auto text-sm font-medium text-primary wrap-anywhere" href={"/campanii/" + clip.campaign_id}>{clip.campaign}</Link>
                  {clip.status === "posted" && clip.post_url && /^https?:\/\//i.test(clip.post_url) && (
                    <a className="inline-flex items-center gap-1" href={clip.post_url} target="_blank" rel="noopener noreferrer">
                      Vezi postarea <ArrowUpRight size={16} aria-hidden />
                    </a>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

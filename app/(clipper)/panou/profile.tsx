import Link from "next/link";
import { ArrowUpRight, Video } from "lucide-react";
import { AchievementGrid } from "@/components/ui/achievement-grid";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { TIERS } from "@/lib/achievements/catalogue";
import { platforms } from "../campanii/[id]/workflow";
import { profileData } from "./data";

export async function Profile({ publicId }: { publicId?: string }) {
  const { id, name, totals, achievements, clips } = await profileData(publicId);
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toLocaleUpperCase("ro");
  const count = achievements.filter(({ tier }) => tier >= 0).length;
  const best = Math.max(-1, ...achievements.map(({ tier }) => tier));

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-8 sm:py-12">
      <PageHeader title={publicId ? "Profil de clipper" : "Profilul meu"} actions={
        <div className="flex flex-wrap gap-2">
          {publicId ? <Button asChild><Link href="/campanii">Campanii</Link></Button>
            : <Button asChild variant="secondary"><Link href={"/clipper/" + id}>Vezi profilul public</Link></Button>}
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
        <h2 className="text-xl font-bold">Achievements <span className="text-sm text-muted">{count} din {achievements.length}{best >= 0 && " · cea mai înaltă treaptă: " + TIERS[best].name}</span></h2>
        <AchievementGrid trophies={achievements} />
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

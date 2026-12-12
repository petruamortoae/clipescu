import { ArrowUpRight, BadgeCheck, Clapperboard, Eye, Flame, Megaphone, Mic2, Milestone, Star, Target, Trophy, Video, Wallet } from "lucide-react";
import Link from "next/link";
import { AchievementGrid } from "@/components/ui/achievement-grid";
import { AchievementIcon } from "@/components/ui/achievement-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
import { EmptyState } from "@/components/ui/empty-state";
import { LevelRing } from "@/components/ui/level-ring";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { StatTile } from "@/components/ui/stat-tile";
import { VideoCard } from "@/components/ui/video-card";
import { TIERS } from "@/lib/achievements/catalogue";
import { count, countOf, percent, PLATFORMS } from "@/lib/analytics/labels";
import { levelName } from "@/lib/points/rules";
import { cn } from "@/lib/utils";
import { EditProfile } from "./profil/edit-profile";
import { profileData, type ProfileData } from "./profile-data";

const day = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "long", timeZone: "Europe/Bucharest" });

/** Section 25.3. `publicId`: the page that everybody can open. Without it: the signed-in clipper. */
export async function Profile({ publicId }: { publicId?: string }) {
  const profile = await profileData(publicId);
  const { id, own, totals, trophies, earnings, firstPass, streak, artists, campaigns } = profile;
  const held = trophies.filter(({ tier }) => tier >= 0);
  const best = Math.max(-1, ...held.map(({ tier }) => tier));
  return (
    <main className="mx-auto w-full max-w-6xl space-y-10 px-4 py-8 sm:px-8 sm:py-12">
      <PageHeader title={publicId ? "Profil de clipper" : "Profilul meu"} actions={!publicId && (
        <div className="flex flex-wrap gap-3">
          <EditProfile name={profile.name} avatar={profile.avatar} bio={profile.bio} canUpload={profile.canUpload}
            chosen={profile.chosen} level={totals.level.level} percent={totals.level.percent}
            trophies={held.map(({ code, title, tier }) => ({ code, title, tier }))} />
          <Button asChild variant="secondary"><Link href={"/clipper/" + id}>Vezi profilul public</Link></Button>
        </div>
      )} />
      <Identity profile={profile} />

      <section aria-label="Cifre" className={cn("grid grid-cols-2 gap-3", earnings ? "md:grid-cols-4" : "md:grid-cols-3")}>
        <StatTile label="Vizualizări verificate" value={totals.views} icon={Eye} className={cn(earnings && "col-span-2")} />
        <StatTile label="Clipuri aprobate" value={totals.approved} icon={BadgeCheck} />
        <StatTile label="Aprobate din prima" value={firstPass === null ? "–" : percent(firstPass)} icon={Target} />
        {earnings && <StatTile label="Câștiguri în lei" value={earnings.value} decimals={2}
          hint={earnings.company ? "în campaniile tale, simulat" : "simulat"} icon={Wallet} className="max-sm:[&_.text-3xl]:text-2xl" />}
        <StatTile label="Zile la rând" value={streak} icon={Flame} />
        <StatTile label="Campanii" value={campaigns.length} icon={Megaphone} />
        <StatTile label="Artiști" value={artists} icon={Mic2} />
      </section>

      <section className="space-y-5">
        <h2 className="text-2xl font-bold tracking-tight">Achievements{" "}
          <span className="block text-sm font-normal tracking-normal text-muted sm:ml-2 sm:inline">
            {held.length} din {trophies.length}{best >= 0 && ` · cea mai înaltă treaptă: ${TIERS[best].name}`}
          </span>
        </h2>
        <AchievementGrid trophies={trophies} />
      </section>

      <section className="space-y-5">
        <h2 className="text-2xl font-bold tracking-tight">Cele mai bune clipuri</h2>
        <BestClips clips={profile.best} own={own} />
      </section>

      <div className="grid gap-10 lg:grid-cols-2">
        <section className="min-w-0 space-y-5">
          <h2 className="text-2xl font-bold tracking-tight">Campanii</h2>
          {!campaigns.length ? <EmptyState icon={Megaphone} title={own ? "Nu ești încă într-o campanie." : "Nu e încă într-o campanie."} /> : (
            <ul className="divide-y divide-border rounded-card border border-border bg-surface">
              {campaigns.map((campaign) => (
                <li key={campaign.id} className="relative flex items-center gap-4 px-5 py-4">
                  <span className="w-12 shrink-0 text-2xl font-bold text-primary tabular-nums">
                    {campaign.rank === null ? "–" : <><span className="sr-only">Locul </span>{campaign.rank}</>}
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/clasament/${campaign.code}`} className="font-medium wrap-anywhere after:absolute after:inset-0">{campaign.title}</Link>
                    <p className="text-sm text-muted">{campaign.artist}{campaign.ended && " · încheiată"}</p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums">{count(campaign.points)} pct.</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="min-w-0 space-y-5">
          <h2 className="text-2xl font-bold tracking-tight">Activitate</h2>
          <Timeline events={profile.events} />
        </section>
      </div>
    </main>
  );
}

function Identity({ profile }: { profile: ProfileData }) {
  const { name, avatar, bio, totals: { level, points, score, approved }, featured, campaigns: [top] } = profile;
  return (
    <Card className="gap-6 p-6 sm:p-8 lg:flex-row lg:items-center">
      <LevelRing name={name} level={level.level} percent={level.percent} avatar={avatar} className="size-28 sm:size-32" />
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 className="text-3xl font-bold tracking-tight wrap-anywhere">{name}</h2>
          {top && top.rank !== null && <Badge variant="primary"><Trophy aria-hidden />Locul {top.rank} în {top.title}</Badge>}
        </div>
        {bio && <p className="max-w-prose wrap-anywhere">{bio}</p>}
        <div className="max-w-md space-y-1.5">
          <p className="flex flex-wrap justify-between gap-x-4 text-sm">
            <span><strong className="text-primary">{levelName(level.level)}</strong> · <CountUp value={points} /> pct.</span>
            <span className="text-muted">{level.next ? `încă ${count(level.remaining)} până la ${levelName(level.next)}` : "Nivelul maxim"}</span>
          </p>
          <Progress value={level.percent} aria-label={`Progresul nivelului ${levelName(level.level)}`} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
        {featured.length > 0 && (
          <ul aria-label="Achievements alese" className="flex gap-2">
            {featured.map(({ code, tier }) => <li key={code} className="flex"><AchievementIcon code={code} tier={tier} className="size-18" /></li>)}
          </ul>
        )}
        <div>
          <p className="text-sm text-muted">Scor superfan</p>
          <p><strong className="text-4xl tabular-nums">{approved ? count(score, 1) : "–"}</strong><span className="text-muted"> / 100</span></p>
        </div>
      </div>
    </Card>
  );
}

function BestClips({ clips, own }: { clips: ProfileData["best"]; own: boolean }) {
  if (!clips.length) return <EmptyState icon={Video} title={own ? "Primul tău clip postat apare aici." : "Nu are încă un clip postat."} />;
  return (
    <ul className="grid gap-4 sm:grid-cols-3">
      {clips.map((clip) => {
        const facts = `${clip.campaign} · ${PLATFORMS[clip.platform]} · ${countOf(clip.views, "vizualizări")}`;
        const post = clip.postUrl && (
          <a className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary" href={clip.postUrl} target="_blank" rel="noopener noreferrer">
            Vezi postarea <ArrowUpRight size={16} aria-hidden />
          </a>
        );
        return (
          <li key={clip.id} className="min-w-0">
            {clip.video ? (
              <VideoCard src={clip.video} poster={clip.poster} title={clip.title} subtitle={facts} className="h-full"
                badge={<Badge variant="primary">Scor {count(clip.score)}</Badge>}>{post}</VideoCard>
            ) : (
              <Card className="h-full gap-3">
                <p><strong className="text-4xl text-primary tabular-nums">{count(clip.score)}</strong><span className="text-muted"> / 100</span></p>
                <h3 className="line-clamp-3 font-semibold wrap-anywhere">{clip.title}</h3>
                <p className="mt-auto text-sm text-muted">{facts}</p>
                {post}
              </Card>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Timeline({ events }: { events: ProfileData["events"] }) {
  if (!events.length) return <EmptyState icon={Clapperboard} title="Aici apar achievements, niveluri și misiuni." />;
  return (
    <ol className="divide-y divide-border rounded-card border border-border bg-surface">
      {events.map(({ key, at, title, detail, trophy }) => (
        <li key={key} className="flex items-center gap-4 px-5 py-3">
          {trophy ? <AchievementIcon {...trophy} plain className="size-11" /> : (
            <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-border text-primary">
              {detail === "Nivel nou" ? <Milestone className="size-5" /> : detail === "Misiune îndeplinită" ? <Star className="size-5" /> : <Trophy className="size-5" />}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="font-medium wrap-anywhere">{title}</p>
            <p className="text-sm text-muted">{trophy ? <span style={{ color: TIERS[trophy.tier].color }}>{TIERS[trophy.tier].name}</span> : detail}</p>
          </div>
          <time dateTime={at} className="shrink-0 text-sm text-muted">{day.format(new Date(at))}</time>
        </li>
      ))}
    </ol>
  );
}

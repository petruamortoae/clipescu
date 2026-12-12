"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowUpRight, Clapperboard, Maximize, Trophy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { AchievementRow } from "@/components/ui/achievement-row";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CountUp } from "@/components/ui/count-up";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VideoCard } from "@/components/ui/video-card";
import { MAX_ANIMATED_ITEMS, rankRow } from "@/lib/motion/presets";
import type { Entry } from "@/lib/sim/compare";
import { useRankToast } from "@/lib/sim/rank-toast";
import { useRanking } from "@/lib/sim/ranking";
import { createClient } from "@/lib/supabase/client";
import type { Awards, PublicCampaign, Winner } from "./data";
import { joinUrlFor } from "./join-url";

/** Newcomers below the top 10 that fit under the QR code. */
const MAX_NEW = 4;
const number = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 1 });

type Props = {
  campaign: PublicCampaign; initial: Entry[]; guests: string[]; awards: Awards; winner: Winner;
  screen: boolean; demo: boolean; drive: boolean; joinUrl: string | null;
  /** A real account, not a QR guest: /join would only show it a lock screen. */
  signedIn: boolean;
  /** The clipper on this phone. Null for visitors and on the big screen. */
  clipperId: string | null;
};

// The browser origin is stable for the lifetime of the document. Resolve it
// after hydration only when the configured URL cannot be used on a phone.
const subscribeOrigin = () => () => {};
const browserOrigin = () => window.location.origin;
const serverOrigin = () => null;

function JoinCode({ code, configured }: { code: string; configured: string | null }) {
  const origin = useSyncExternalStore(subscribeOrigin, browserOrigin, serverOrigin);
  const url = configured ?? joinUrlFor(code, origin);
  if (!url) return (
    <p role="status" className="text-sm text-warn">
      Pentru scanare de pe telefon, deschide clasamentul la adresa publică a aplicației sau la adresa din rețeaua locală.
    </p>
  );
  return (
    <a href={url} aria-label="Intră în campanie" className="block w-[min(68vw,40dvh)] max-w-full">
      <QRCodeSVG value={url} level="M" marginSize={4} size={512} className="h-auto w-full rounded-xl" />
    </a>
  );
}

function Simulator() {
  const [delayed, setDelayed] = useState(false);
  useEffect(() => {
    let timer: number | undefined;
    const controller = new AbortController();
    async function tick() {
      const started = Date.now();
      try {
        if (document.hidden) return;
        const response = await fetch("/api/sim/tick", {
          method: "POST", credentials: "same-origin", signal: controller.signal,
        });
        if (!controller.signal.aborted) setDelayed(!response.ok);
      } catch {
        if (!controller.signal.aborted) setDelayed(true);
      } finally {
        // Every 2 seconds, or right after a call that took longer.
        if (!controller.signal.aborted) {
          timer = window.setTimeout(tick, Math.max(100, 2000 - (Date.now() - started)));
        }
      }
    }
    void tick();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, []);
  return <Badge variant={delayed ? "warn" : "ok"}>{delayed ? "Se reia simularea…" : "Simulare activă"}</Badge>;
}

function WeeklyClip({ winner, entries }: { winner: Winner; entries: Entry[] }) {
  if (!winner) return <EmptyState icon={Clapperboard} title="Primul clip cu scor va apărea aici." />;
  const author = entries.find((r) => r.clipper_id === winner.clipperId);
  return (
    <div className="mx-auto max-w-sm">
      <VideoCard key={winner.id} title={winner.title} subtitle={author?.display_name} src={winner.src}
        poster={winner.poster} badge={<Badge variant="primary">Scor · {number.format(winner.score ?? 0)} / 100</Badge>}>
        {winner.preview && <p className="text-sm text-muted">Previzualizare din biblioteca de clipuri.</p>}
        {!winner.src && <p className="text-sm text-muted">Videoclipul nu este disponibil pentru redare.</p>}
        {winner.link && <Button asChild><a href={winner.link} target="_blank" rel="noopener noreferrer">
          Vezi postarea <ArrowUpRight aria-hidden />
        </a></Button>}
      </VideoCard>
    </div>
  );
}

export function Board({ campaign, initial, guests, awards, winner, screen, demo, drive, joinUrl, signedIn, clipperId }: Props) {
  const { entries, previous, newcomers, connected } = useRanking(campaign.id, initial, guests);
  useRankToast(entries, clipperId);
  const reduced = useReducedMotion();
  const router = useRouter();
  const base = "/clasament/" + campaign.code;
  const join = signedIn ? "/campanii/" + campaign.id : "/join/" + campaign.code;
  const open = campaign.status === "live" && !campaign.requires_approval;
  const shown = screen ? entries.slice(0, 10) : entries;
  const fresh = new Set(newcomers);
  const waiting = newcomers.map((id) => entries.findIndex((r) => r.clipper_id === id)).filter((rank) => rank >= 10);
  const newPlayers = waiting.slice(0, MAX_NEW);

  useEffect(() => {
    const db = createClient();
    let timer: number | undefined;
    const channel = db.channel("awards:" + campaign.id)
      .on("postgres_changes", { event: "*", table: "clipper_achievements", schema: "public" }, () => {
        if (timer !== undefined) return;
        timer = window.setTimeout(() => { timer = undefined; router.refresh(); }, 600);
      }).subscribe();
    return () => { window.clearTimeout(timer); void db.removeChannel(channel); };
  }, [router, campaign.id]);

  const ranking = !shown.length ? (
    <EmptyState icon={Trophy} title="Clasamentul așteaptă primul clip." />
  ) : (
    <ol aria-label="Top clipperi" className={screen
      ? "grid min-h-0 flex-1 divide-y divide-border lg:grid-rows-10"
      : "divide-y divide-border rounded-card border border-border bg-surface"}>
      {shown.map((row, i) => {
        const badges = awards.filter((award) => award.clipper_id === row.clipper_id);
        return (
          <motion.li key={row.clipper_id} {...rankRow(i, previous[i] !== row.clipper_id, reduced)}
            className={screen
              ? "flex min-w-0 items-center gap-[1vw] py-2 text-[clamp(1.05rem,min(2.2vw,4.2dvh),4rem)] leading-tight tabular-nums lg:py-0"
              : "flex items-center gap-3 p-3 tabular-nums sm:px-6 sm:py-4"}>
            <strong className={"w-[2ch] shrink-0 text-right " + (i < 3 ? "text-primary" : "text-muted")}>{i + 1}</strong>
            <div className="min-w-0 flex-1">
              <div className={"flex items-center gap-2 " + (screen ? "" : "flex-wrap")}>
                <Link href={"/clipper/" + row.clipper_id} className="min-w-0 truncate font-bold hover:text-primary">
                  {row.display_name}
                </Link>
                {screen && fresh.has(row.clipper_id) && <Badge variant="accent" className="h-auto shrink-0 px-[0.7em] py-[0.15em] text-[0.55em]">Nou</Badge>}
                <AchievementRow achievements={badges} max={3}
                  className={screen ? "hidden shrink-0 xl:inline-flex [&_[role=img]]:size-[min(2vw,4dvh)]" : undefined} />
              </div>
              {!screen && <p className="text-sm text-muted">
                {row.level === "Platina" ? "Platină" : row.level} · {number.format(row.verified_views)} vizualizări verificate
              </p>}
            </div>
            <div className="shrink-0 text-right">
              <strong className="font-bold text-primary">{i < MAX_ANIMATED_ITEMS ? <CountUp value={row.points} /> : number.format(row.points)} pct.</strong>
              {!screen && <p className="text-xs text-muted">Superfan · {number.format(row.superfan_score)}</p>}
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
  const status = <Badge variant={connected ? "ok" : "neutral"}>{connected ? "În direct" : "Actualizare periodică"}</Badge>;

  if (screen) return (
    <main className={"grid min-h-dvh gap-6 bg-bg p-5 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_30vw] lg:grid-rows-[minmax(0,1fr)] lg:gap-[3vw] lg:p-[3dvh] " +
      (demo ? "lg:h-[calc(100dvh-1.5rem)]" : "lg:h-dvh")}>
      <section className="flex min-h-0 min-w-0 flex-col">
        <div className="flex flex-wrap items-center gap-3">
          <Link href={base} aria-label="Înapoi la clasament" className="text-muted hover:text-primary"><ArrowLeft /></Link>
          <span className="font-bold text-primary">CLIPESCU · TOP 10</span>{status}
        </div>
        <h1 className="my-[1.5dvh] truncate text-[clamp(1.6rem,min(3.2vw,5dvh),5rem)] leading-tight font-bold">{campaign.title}</h1>
        {ranking}
      </section>
      <aside className="flex min-h-0 min-w-0 flex-col items-center justify-center gap-[1.6dvh] rounded-card border border-border bg-surface p-[2dvh] text-center">
        <div className="flex flex-wrap justify-center gap-2">
          {drive && <Simulator />}
          <Badge variant="accent">{campaign.code}</Badge>
        </div>
        <h2 className="text-[clamp(1.4rem,min(2.4vw,4dvh),4rem)] leading-tight font-bold">
          {open ? "Scanează și intră" : campaign.requires_approval ? "Acces cu aprobare" : "Campanie încheiată"}
        </h2>
        {open && <JoinCode code={campaign.code} configured={joinUrl} />}
        <Link className="text-sm font-semibold text-primary lg:text-[1.25vw]" href={open ? join : "/campanii/" + campaign.id}>
          {open ? "Participă de pe telefon" : "Vezi campania"}
        </Link>
        {newPlayers.length > 0 && (
          <div className="w-full space-y-1 border-t border-border pt-2 text-left">
            <p className="text-xs font-medium text-muted">Nou în clasament</p>
            {newPlayers.map((rank) => <p key={entries[rank].clipper_id} className="flex items-center gap-2 text-lg font-bold tabular-nums lg:text-[min(1.45vw,2.7dvh)]">
              <span className="min-w-0 flex-1 truncate">#{rank + 1} · {entries[rank].display_name}</span>
              <span className="shrink-0 text-primary">{number.format(entries[rank].points)} pct.</span>
            </p>)}
            {waiting.length > MAX_NEW && <p className="text-sm text-muted">și încă {waiting.length - MAX_NEW}</p>}
          </div>
        )}
      </aside>
    </main>
  );

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
      <Link href={"/campanii/" + campaign.id} className="inline-flex items-center gap-2 text-sm text-muted hover:text-text">
        <ArrowLeft aria-hidden size={16} /> Înapoi la campanie
      </Link>
      <PageHeader title={campaign.title} description={status} className="wrap-anywhere" actions={
        <>
          <Button asChild variant="secondary"><Link href={base + "?ecran=1"}><Maximize aria-hidden /> Ecran mare</Link></Button>
          {open && <Button asChild><Link href={join}>Participă</Link></Button>}
        </>
      } />
      <Tabs defaultValue="ranking">
        <TabsList>
          <TabsTrigger value="ranking">Top clipperi</TabsTrigger>
          <TabsTrigger value="weekly" onClick={() => router.refresh()}>Clipul săptămânii</TabsTrigger>
        </TabsList>
        <TabsContent value="ranking">{ranking}</TabsContent>
        <TabsContent value="weekly"><WeeklyClip winner={winner} entries={entries} /></TabsContent>
      </Tabs>
    </main>
  );
}

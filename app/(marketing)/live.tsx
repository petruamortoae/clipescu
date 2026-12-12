"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Asterisk, Eye, Megaphone, Trophy, UsersRound } from "lucide-react";
import { motion } from "motion/react";
import { Badge } from "@/components/ui/badge";
import { CountUp } from "@/components/ui/count-up";
import { EmptyState } from "@/components/ui/empty-state";
import { rankRow } from "@/lib/motion/presets";
import type { Entry } from "@/lib/sim/compare";
import { useRanking } from "@/lib/sim/ranking";
import { cn } from "@/lib/utils";
import { Kicker, container, heading, pill, takesDe } from "./brand";
import type { Landing } from "./data";

/** The three totals move slowly: one refresh of the page every five minutes is enough. */
const REFRESH_MS = 5 * 60 * 1000;

export function LiveNumbers({ numbers }: Pick<Landing, "numbers">) {
  const router = useRouter();
  useEffect(() => {
    // Reconcile public totals and the catalog together, not for each Realtime row. The top five
    // has its own live channel, so the rest of the page only needs a rare refresh.
    // One timer, set again after each refresh: no fixed schedule that a late tick could fall behind.
    let last = Date.now();
    let timer = 0;
    const plan = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, Math.max(0, last + REFRESH_MS - Date.now()));
    };
    const refresh = () => {
      // A hidden tab waits for its return: the handler below refreshes it if the time has passed.
      if (document.hidden) return;
      if (Date.now() - last >= REFRESH_MS) {
        last = Date.now();
        router.refresh();
      }
      plan();
    };
    plan();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  const metrics = [
    { one: ["campanie", "activă"], many: ["campanii", "active"], value: numbers.active, Icon: Megaphone },
    { one: ["clipper"], many: ["clipperi"], value: numbers.clippers, Icon: UsersRound },
    { one: ["vizualizare", "verificată"], many: ["vizualizări", "verificate"], value: numbers.views, Icon: Eye },
  ];
  return (
    <section aria-label="Clipescu în cifre" className="bg-primary text-on-primary">
      <ul className={cn(container, "flex items-center justify-between gap-2 py-5 sm:py-7")}>
        {metrics.map(({ one, many, value, Icon }, i) => (
          <li key={many[0]} className="contents">
            {i > 0 && <Asterisk aria-hidden strokeWidth={3} className="size-[clamp(0.8rem,3vw,2.5rem)] shrink-0" />}
            <div className="flex min-w-0 items-center gap-[clamp(0.5rem,1.2vw,1.25rem)] max-sm:flex-col max-sm:gap-1 max-sm:text-center">
              <Icon aria-hidden strokeWidth={1.75} className="size-[clamp(1.75rem,4.5vw,4rem)] shrink-0 max-sm:hidden" />
              <strong className="text-[clamp(1.35rem,4.4vw,4.2rem)] leading-none font-extrabold tracking-[-0.045em] tabular-nums">
                {value === null ? <><span aria-hidden>—</span><span className="sr-only">Date indisponibile:</span></> : <CountUp value={value} />}
              </strong>{" "}
              <span className="text-[clamp(0.8rem,1.7vw,1.6rem)] leading-none font-bold tracking-tight">
                {(value === 1 ? one : many).map((line, n) => (
                  <span key={line} className="block">{n === 0 && value !== null && takesDe(value) && "de "}{line} </span>
                ))}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

type BoardCampaign = Pick<NonNullable<Landing["featured"]>, "id" | "code" | "artist_name" | "daily_submission_cap">;

// The trophy of the place: champion, podium, top 10.
const trophies = ["campion", "podium", "podium", "top-10", "top-10"];

const lessMotion = "(prefers-reduced-motion: reduce)";
const prefersLess = () => window.matchMedia(lessMotion).matches;
function watchMotion(onChange: () => void) {
  const query = window.matchMedia(lessMotion);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function Board({ campaign, initial }: { campaign: BoardCampaign; initial: Entry[] | null }) {
  const { entries, connected, previous } = useRanking(campaign.id, initial ?? []);
  const reduced = useSyncExternalStore(watchMotion, prefersLess, () => false);
  return (
    <>
      {entries.length ? (
        <ol>
          {entries.slice(0, 5).map((entry, index) => (
            <motion.li key={entry.clipper_id} {...rankRow(index, previous[index] !== entry.clipper_id, reduced)}
              className={cn("flex min-w-0 items-center gap-3 border-b border-border py-2.5 text-lg font-bold tabular-nums sm:gap-5 sm:text-2xl",
                index === 0 && "text-primary")}>
              <span className="text-sm font-medium text-muted">0{index + 1}</span>
              <Image src={`/landing/${trophies[index]}.webp`} alt="" width={144} height={144} unoptimized className="size-11 shrink-0 sm:size-13" />
              <Link href={"/clipper/" + entry.clipper_id} className="min-w-0 flex-1 truncate tracking-tight hover:text-primary">
                {entry.display_name}
              </Link>
              <strong className="shrink-0 text-base sm:text-xl">
                <CountUp value={entry.points} /> <small className="font-normal">pct.</small>
              </strong>
            </motion.li>
          ))}
        </ol>
      ) : (
        <EmptyState icon={Trophy} title={initial === null && !connected
          ? "Clasamentul se încarcă." : "Primul clip aprobat deschide clasamentul."} />
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Badge variant={connected ? "ok" : "neutral"}>
          <span aria-hidden className="size-1.5 rounded-full bg-current" />
          {connected ? "În direct" : "Actualizare periodică"}
        </Badge>
        <Link href={"/clasament/" + encodeURIComponent(campaign.code)}
          className="inline-flex items-center gap-2 font-semibold text-primary hover:underline">
          Vezi clasamentul complet <ArrowUpRight aria-hidden size={18} />
        </Link>
      </div>
    </>
  );
}

export function TopFive({ campaigns, boards }: { campaigns: BoardCampaign[]; boards: Landing["boards"] }) {
  const [selected, setSelected] = useState(campaigns[0].id);
  const campaign = campaigns.find(({ id }) => id === selected) ?? campaigns[0];

  return (
    <section id="clasament" aria-labelledby="top-five"
      className="grid scroll-mt-6 items-start gap-10 py-16 sm:py-20 lg:grid-cols-[5fr_6fr] lg:gap-20 lg:py-28">
      <div>
        <Kicker>Clasament</Kicker>
        <h2 id="top-five" className={cn(heading, "my-6")}>Top 5 <span className="text-primary">clipperi.</span></h2>
        <p className="max-w-xl text-lg leading-relaxed text-pretty text-muted">
          Cine a strâns cele mai multe puncte în fiecare campanie. Primești bonusuri pentru clipurile
          aprobate din prima și pentru zilele la rând în care postezi.
        </p>
        <div className="mt-8 flex items-center gap-6 border-t border-border pt-6">
          <p className="shrink-0 text-6xl leading-none font-extrabold tracking-tighter text-accent">
            {campaign.daily_submission_cap}<span className="ml-1.5 text-xl tracking-normal">/ zi</span>
          </p>
          <p className="max-w-sm text-muted">
            <strong className="text-text">Calitate, nu cantitate.</strong> Limita zilnică te ajută să alegi
            momentul bun, nu să postezi orice. Atâtea clipuri poți trimite în campania {campaign.artist_name}. La Aur și Platină ai încă două.
          </p>
        </div>
      </div>
      <div className="min-w-0">
        <div role="group" aria-label="Clasament după artist" className="mb-4 flex flex-wrap gap-2">
          {campaigns.map(({ id, artist_name }) => (
            <button key={id} type="button" aria-pressed={id === campaign.id} onClick={() => setSelected(id)} className={pill}>
              {artist_name}
            </button>
          ))}
        </div>
        <Board key={campaign.id} campaign={campaign} initial={boards[campaign.id] ?? null} />
      </div>
    </section>
  );
}

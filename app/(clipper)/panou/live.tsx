"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Wallet, Eye, Flame, Layers3, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CountUp } from "@/components/ui/count-up";
import { LevelRing } from "@/components/ui/level-ring";
import { Progress } from "@/components/ui/progress";
import { StatTile } from "@/components/ui/stat-tile";
import { toast } from "@/components/ui/toast";
import { listen } from "@/lib/supabase/listen";
import { flamePulse, levelCard, levelUp, MAX_ANIMATED_ITEMS, missionCheck, missionComplete, pageFade, pointsChip } from "@/lib/motion/presets";
import { quantity } from "../campanii/campaign-card";
import type { Dashboard } from "./data";
import { claimMission, syncReviews } from "./actions";

function useDashboardUpdates(id: string) {
  const router = useRouter();
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    function refresh() {
      if (!active) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => router.refresh(), 150);
    }
    async function reconcile(campaignId: string | null) {
      if (!active) return;
      try {
        const synced = await syncReviews(campaignId);
        if (active) setUnavailable(!synced);
      } catch {
        if (active) setUnavailable(true);
      }
      refresh();
    }
    const filter = "clipper_id=eq." + id;
    // View points also change the row. Only a new decision has to be counted again.
    const decided = new Map<string, string>();
    const leave = listen((db) => db.channel("dashboard:" + id)
      .on("postgres_changes", { event: "*", schema: "public", table: "submissions", filter }, ({ new: row }) => {
        refresh();
        if ("status" in row && ["approved", "posted", "rejected"].includes(String(row.status)) &&
          decided.get(String(row.id)) !== row.status) {
          decided.set(String(row.id), String(row.status));
          void reconcile(String(row.campaign_id));
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "clipper_stats", filter }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "clipper_achievements", filter }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "campaign_members", filter }, refresh),
    () => void reconcile(null), () => setUnavailable(true));
    const resume = () => { if (!document.hidden) void reconcile(null); };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
      leave();
    };
  }, [router, id]);
  return unavailable;
}

export function LiveTotals({ id, totals }: Pick<Dashboard, "totals"> & { id: string }) {
  const offline = useDashboardUpdates(id);
  const reduced = useReducedMotion();
  const { level, points, views, earnings } = totals;
  const previous = useRef(points);
  const [delta, setDelta] = useState(0);

  useEffect(() => {
    const gained = points - previous.current;
    previous.current = points;
    if (gained > 0 && !reduced) window.requestAnimationFrame(() => setDelta(gained));
  }, [points, reduced]);

  return (
    <>
      {offline && <p role="status" className="text-sm text-warn">Actualizarea automată este întreruptă. Reîncarcă pagina pentru ultimele rezultate.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div data-points-tile className="relative">
          <StatTile className="h-full" label="Puncte totale" value={points} icon={Zap} />
          {delta > 0 && !reduced && <motion.span key={points} aria-hidden initial="hidden" animate="show"
            onAnimationComplete={() => setDelta(0)} variants={pointsChip}
            className="pointer-events-none absolute right-4 bottom-3 font-bold text-primary">+{delta}</motion.span>}
        </div>
        <StatTile label="Nivel" icon={Layers3} value={
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={level.level} className="inline-block text-primary" variants={reduced ? pageFade : levelUp}
              initial="hidden" animate="show" exit="exit">{level.level === "Platina" ? "Platină" : level.level}</motion.span>
          </AnimatePresence>
        } hint={level.next ? level.remaining.toLocaleString("ro-RO") + " pct. până la " +
          (level.next === "Platina" ? "Platină" : level.next) : "Ai atins nivelul maxim."} />
        <StatTile label="Câștiguri în lei" value={earnings} decimals={2} hint="Simulat" icon={Wallet} />
        <StatTile label="Vizualizări verificate" value={views} icon={Eye} />
      </div>
    </>
  );
}

const factor = (value: number) => "x" + value.toLocaleString("ro-RO");

/** Section 27.7: the streak that runs now and what it brings tonight. */
export function StreakFlame({ streak, name, avatar, level }: Pick<Dashboard, "streak" | "avatar"> &
  Pick<Dashboard["totals"], "level"> & { name: string }) {
  const { days, postedToday, settled, multiplier, next } = streak;
  const missing = days < 3 ? 3 - days : 7 - days;
  const tonight = postedToday ? multiplier : 1;
  const reduced = useReducedMotion();
  // The clip of today came in while the page is open: one pulse.
  const [before, setBefore] = useState(postedToday);
  const [pulse, setPulse] = useState(0);
  if (before !== postedToday) {
    setBefore(postedToday);
    if (postedToday) setPulse(pulse + 1);
  }
  // Grows for a week, then it stays.
  const size = 28 + 4 * Math.min(days, 7);
  return (
    <section aria-label="Seria ta" className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-card border border-border bg-surface p-5">
      <div aria-hidden className="flex items-center gap-2">
        <LevelRing name={name} level={level.level} percent={level.percent} avatar={avatar} />
        <motion.span key={pulse} initial={pulse && !reduced ? "hidden" : false} animate="show" variants={flamePulse}
          className="grid size-14 place-items-center">
          <Flame strokeWidth={1.75} style={{ width: size, height: size }}
            className={days ? (postedToday ? "fill-primary/25 text-primary" : "text-warn") : "text-muted"} />
        </motion.span>
      </div>
      <div className="min-w-0 flex-1 basis-56">
        <p className="text-xl font-bold">
          {days ? quantity(days, "zi", "zile") + " la rând" : "Nicio serie pornită"}
        </p>
        <p className="text-sm text-muted">
          {!days ? "Postează un clip aprobat azi și pornești seria."
            : !postedToday ? "Postează azi, altfel seria se oprește la miezul nopții." +
                (next > 1 ? " Cu un clip azi ai " + factor(next) + "." : "")
              : settled ? "Bonusul pentru ziua de azi e stabilit."
                : days >= 7 ? "Se aplică la punctele de azi din vizualizări și din clipuri aprobate din prima."
                  : "Încă " + (missing === 1 ? "o zi" : missing + " zile") + " la rând și bonusul devine " + factor(days < 3 ? 1.2 : 1.5) + "."}
        </p>
      </div>
      {tonight > 1 && !settled && (
        <p className="text-lg font-bold text-primary">{factor(tonight)} la miezul nopții</p>
      )}
    </section>
  );
}

/** The reward stays open on the card this long. */
const OPENED_MS = 1800;

export function ClaimMission({ mission }: { mission: Dashboard["missions"][number] }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [pending, startTransition] = useTransition();
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (!opened) return;
    const timer = window.setTimeout(() => setOpened(false), OPENED_MS);
    return () => window.clearTimeout(timer);
  }, [opened]);
  const points = "+" + mission.reward_points.toLocaleString("ro-RO");
  if (opened) return (
    <motion.p role="status" initial="hidden" animate="show" variants={reduced ? pageFade : levelCard}
      className="rounded-2xl border border-primary/40 bg-primary/10 py-3 text-center text-2xl font-bold text-primary">{points} puncte</motion.p>
  );
  if (!mission.complete || mission.claimed) return null;
  return (
    <Button size="sm" className="w-fit" disabled={pending} onClick={() => startTransition(async () => {
      const { error } = await claimMission(mission.id).catch(() => ({ error: "Nu am putut adăuga punctele. Verifică conexiunea." }));
      if (error) toast.error(error);
      else setOpened(true);
      router.refresh();
    })}>
      {pending ? "Se adaugă…" : "Revendică " + points}
    </Button>
  );
}

export function MissionProgress({ mission, index }: { mission: Dashboard["missions"][number]; index: number }) {
  const reduced = useReducedMotion();
  const show = mission.complete && index < MAX_ANIMATED_ITEMS;
  return (
    <motion.div key={mission.complete ? "done" : "active"} initial="hidden" animate="show"
      variants={show ? (reduced ? pageFade : missionComplete) : undefined} className="mt-auto space-y-2">
      <Progress value={mission.complete ? 100 : Math.min(99, mission.progress / Math.max(1, mission.target) * 100)}
        aria-label={mission.title} />
      <p className="flex items-center gap-1 text-sm tabular-nums text-muted">
        {mission.complete ? (
          <>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              className="text-ok" strokeWidth="2.5" aria-hidden>
              <motion.path variants={show && !reduced ? missionCheck : undefined} d="m4 12 5 5L20 6" />
            </svg>
            {mission.claimed ? "Misiune îndeplinită, puncte primite" : "Misiune îndeplinită"}
          </>
        ) : <><CountUp value={mission.progress} /> / {mission.target.toLocaleString("ro-RO")}</>}
      </p>
    </motion.div>
  );
}

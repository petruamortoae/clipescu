"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Wallet, Eye, Flame, Layers3, Zap } from "lucide-react";
import { AchievementIcon } from "@/components/ui/achievement-icon";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { StatTile } from "@/components/ui/stat-tile";
import { toast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import { listen } from "@/lib/supabase/listen";
import { ACHIEVEMENT_MS, achievementIcon, achievementOverlay, achievementTitle, BONUS_MS, bonusLine, celebrate,
  levelUp, MAX_ANIMATED_ITEMS, missionCheck, missionComplete, pageFade, pointsChip, pointsFlight } from "@/lib/motion/presets";
import { quantity } from "../campanii/campaign-card";
import type { Dashboard } from "./data";
import { claimMission, syncReviews } from "./actions";

type Award = Dashboard["achievements"][number];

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
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "clipper_events", filter }, refresh)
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

const DOTS = 6;

const onVisibility = (change: () => void) => {
  document.addEventListener("visibilitychange", change);
  return () => document.removeEventListener("visibilitychange", change);
};

/** Plays the saved rewards one after another: the points fly from their tile into the XP bar. */
function useBonuses(bonuses: Dashboard["bonuses"]) {
  const router = useRouter();
  const [current, setCurrent] = useState(bonuses.at(0));
  const [played, setPlayed] = useState<string[]>([]);
  const visible = useSyncExternalStore(onVisibility, () => !document.hidden, () => true);
  // A reward leaves the list once it is seen. The same one can come back after a demo reset.
  const listed = played.filter((id) => bonuses.some((bonus) => bonus.id === id));
  if (listed.length !== played.length) setPlayed(listed);
  const next = bonuses.find(({ id }) => !played.includes(id));
  if (!current && next) setCurrent(next);
  useEffect(() => {
    // It waits for the window, so nobody misses it behind another one.
    if (!current || !visible) return;
    const seen = createClient().from("clipper_events").update({ seen: true }).eq("id", current.id).then(() => {});
    const timer = window.setTimeout(() => {
      setPlayed((ids) => [...ids, current.id]);
      setCurrent(undefined);
      // So that "Back" does not bring the page with rewards that already played.
      void Promise.resolve(seen).then(() => router.refresh());
    }, BONUS_MS);
    return () => window.clearTimeout(timer);
  }, [current, visible, router]);
  return visible ? current : undefined;
}

export function LiveTotals({ id, totals, achievements, bonuses }:
  Pick<Dashboard, "totals" | "achievements" | "bonuses"> & { id: string }) {
  const bonus = useBonuses(bonuses);
  const from = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [way, setWay] = useState<{ id: string; x: number; y: number } | null>(null);
  const offline = useDashboardUpdates(id);
  const reduced = useReducedMotion();
  const { level, points, views, earnings } = totals;
  const previous = useRef({ achievements, points, rank: level.index });
  const [awards, setAwards] = useState<Award[]>([]);
  const [delta, setDelta] = useState(0);
  const current = awards[0];

  useEffect(() => {
    if (!bonus || reduced) return;
    const frame = window.requestAnimationFrame(() => {
      const a = from.current?.getBoundingClientRect();
      const b = bar.current?.getBoundingClientRect();
      if (a && b) setWay({ id: bonus.id, x: b.left + b.width / 2 - a.left - 24, y: b.top + b.height / 2 - a.bottom + 24 });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [bonus, reduced]);

  useEffect(() => {
    const old = previous.current;
    previous.current = { achievements, points, rank: level.index };
    const unlocked = achievements.filter((a) => a.unlocked &&
      !old.achievements.some((item) => item.code === a.code && item.unlocked));
    if (level.index > old.rank && !unlocked.length) void celebrate();
    if (points > old.points || unlocked.length) {
      window.requestAnimationFrame(() => {
        if (!reduced && points > old.points) setDelta(points - old.points);
        if (unlocked.length) setAwards((items) => [...items, ...unlocked]);
      });
    }
  }, [points, achievements, level.index, reduced]);

  useEffect(() => {
    if (!current) return;
    void celebrate();
    const dismiss = () => setAwards((items) => items.slice(1));
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") dismiss(); };
    const timeout = window.setTimeout(dismiss, ACHIEVEMENT_MS);
    window.addEventListener("keydown", key);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("keydown", key);
    };
  }, [current]);

  return (
    <>
      {offline && <p role="status" className="text-sm text-warn">Actualizarea automată este întreruptă. Reîncarcă pagina pentru ultimele rezultate.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div ref={from} className="relative">
          {bonus && way?.id === bonus.id && Array.from({ length: DOTS }, (_, index) => (
            <motion.span key={bonus.id + index} aria-hidden custom={{ ...way, index }} variants={pointsFlight}
              initial="hidden" animate="show"
              className="pointer-events-none absolute bottom-3 left-4 z-20 size-3 rounded-full bg-primary shadow-[0_0_16px_var(--color-primary)]" />
          ))}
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
        } hint={
          <div className="mt-1 space-y-2">
            <div ref={bar}><Progress aria-label="Progresul nivelului" value={level.percent} /></div>
            <AnimatePresence mode="wait" initial={false}>
              {bonus && <motion.p key={bonus.id} role="status" variants={reduced ? pageFade : bonusLine}
                initial="hidden" animate="show" exit="exit" className="font-semibold text-primary">
                +{bonus.points.toLocaleString("ro-RO")} {bonus.label}
              </motion.p>}
            </AnimatePresence>
            <p>{level.next ? level.remaining.toLocaleString("ro-RO") + " pct. până la " +
              (level.next === "Platina" ? "Platină" : level.next) : "Ai atins nivelul maxim."}</p>
          </div>
        } />
        <StatTile label="Câștiguri în lei" value={earnings} decimals={2} hint="Simulat" icon={Wallet} />
        <StatTile label="Vizualizări verificate" value={views} icon={Eye} />
      </div>
      <AnimatePresence>
        {current && (
          <motion.div key={current.code} initial="hidden" animate="show" exit="exit"
            variants={reduced ? pageFade : achievementOverlay}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-bg/95 p-6 text-center">
            <button type="button" className="absolute inset-0 z-10" aria-label={"Închide · " + current.title}
              onClick={() => setAwards((items) => items.slice(1))} />
            <motion.span variants={reduced ? pageFade : achievementIcon}>
              <AchievementIcon achievement={current} className="size-32" />
            </motion.span>
            <motion.span variants={reduced ? pageFade : achievementTitle} className="space-y-2" role="status">
              <span className="block font-semibold text-primary">Achievements · Ai deblocat</span>
              <strong className="block text-4xl">{current.title}</strong>
              <span className="block text-muted">{current.indicator}</span>
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const factor = (value: number) => "x" + value.toLocaleString("ro-RO");

/** Section 27.7: the streak that runs now and what it brings tonight. */
export function StreakFlame({ streak }: Pick<Dashboard, "streak">) {
  const { days, postedToday, settled, multiplier, next } = streak;
  const missing = days < 3 ? 3 - days : 7 - days;
  const tonight = postedToday ? multiplier : 1;
  return (
    <section aria-label="Seria ta" className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-card border border-border bg-surface p-5">
      <Flame aria-hidden size={40} strokeWidth={1.75}
        className={days ? (postedToday ? "fill-primary/25 text-primary" : "text-warn") : "text-muted"} />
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

export function ClaimMission({ mission }: { mission: Dashboard["missions"][number] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  if (!mission.complete || mission.claimed) return null;
  return (
    <Button size="sm" className="w-fit" disabled={pending} onClick={() => startTransition(async () => {
      const { error } = await claimMission(mission.id).catch(() => ({ error: "Nu am putut adăuga punctele. Verifică conexiunea." }));
      if (error) toast.error(error);
      router.refresh();
    })}>
      {pending ? "Se adaugă…" : "Revendică +" + mission.reward_points.toLocaleString("ro-RO")}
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
        ) : mission.progress.toLocaleString("ro-RO") + " / " + mission.target.toLocaleString("ro-RO")}
      </p>
    </motion.div>
  );
}

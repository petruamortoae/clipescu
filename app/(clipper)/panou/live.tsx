"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Wallet, Eye, Layers3, Zap } from "lucide-react";
import { AchievementIcon } from "@/components/ui/achievement-icon";
import { Progress } from "@/components/ui/progress";
import { StatTile } from "@/components/ui/stat-tile";
import { createClient } from "@/lib/supabase/client";
import { ACHIEVEMENT_MS, achievementIcon, achievementOverlay, achievementTitle, celebrate, levelUp,
  MAX_ANIMATED_ITEMS, missionCheck, missionComplete, pageFade, pointsChip } from "@/lib/motion/presets";
import type { Dashboard } from "./data";
import { syncReviews } from "./actions";

type Award = Dashboard["achievements"][number];

function useDashboardUpdates(id: string) {
  const router = useRouter();
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const db = createClient();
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
    const channel = db.channel("dashboard:" + id)
      .on("postgres_changes", { event: "*", schema: "public", table: "submissions", filter }, ({ new: row }) => {
        if ("status" in row && ["approved", "posted", "rejected"].includes(String(row.status))) {
          void reconcile(String(row.campaign_id));
        } else refresh();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "clipper_stats", filter }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "clipper_achievements", filter }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "campaign_members", filter }, refresh)
      .subscribe((state) => {
        if (state === "SUBSCRIBED") void reconcile(null);
        if (state === "CHANNEL_ERROR" || state === "TIMED_OUT") {
          if (active) setUnavailable(true);
        }
      });
    const resume = () => { if (!document.hidden) void reconcile(null); };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
      void db.removeChannel(channel);
    };
  }, [router, id]);
  return unavailable;
}

export function LiveTotals({ id, totals, achievements }: Pick<Dashboard, "totals" | "achievements"> & { id: string }) {
  const offline = useDashboardUpdates(id);
  const reduced = useReducedMotion();
  const { level, points, views, earnings } = totals;
  const previous = useRef({ achievements, points, rank: level.index });
  const [awards, setAwards] = useState<Award[]>([]);
  const [delta, setDelta] = useState(0);
  const current = awards[0];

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
        <div className="relative">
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
            <Progress aria-label="Progresul nivelului" value={level.percent} />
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
              <span className="block text-muted">{current.description}</span>
            </motion.span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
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
            Misiune îndeplinită
          </>
        ) : mission.progress.toLocaleString("ro-RO") + " / " + mission.target.toLocaleString("ro-RO")}
      </p>
    </motion.div>
  );
}

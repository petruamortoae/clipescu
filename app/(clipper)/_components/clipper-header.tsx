"use client";

import { LogOut } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { CountUp } from "@/components/ui/count-up";
import { Progress } from "@/components/ui/progress";
import { barPulse, bonusLine, celebrate, levelUp, pageFade, pointsFlight } from "@/lib/motion/presets";
import { levelProgress } from "@/lib/points/rules";
import { signOut } from "@/lib/supabase/sign-out";
import { cn } from "@/lib/utils";
import { Unlock } from "./unlock";
import { useRewards, type Reward } from "./use-rewards";

const LINKS = [
  { href: "/panou", label: "Panou" }, { href: "/campanii", label: "Campanii" },
  { href: "/recompense", label: "Recompense" }, { href: "/panou/profil", label: "Profil" },
];
const DOTS = 6;
/** The points of a mission that come this soon after a press fly from the place that was pressed. */
const PRESS_MS = 8000;

const levelName = (level: string) => (level === "Platina" ? "Platină" : level);

/** The dots start at the button just pressed, at the points tile, or at the bottom of the screen. */
function useFlight(reward: Reward | undefined, bar: RefObject<HTMLDivElement | null>) {
  const press = useRef<{ x: number; y: number; at: number } | null>(null);
  const [flight, setFlight] = useState<{ id: string; left: number; top: number; x: number; y: number } | null>(null);
  useEffect(() => {
    const remember = (event: PointerEvent) => { press.current = { x: event.clientX, y: event.clientY, at: Date.now() }; };
    window.addEventListener("pointerdown", remember, { passive: true });
    return () => window.removeEventListener("pointerdown", remember);
  }, []);
  useEffect(() => {
    if (reward?.kind !== "points") return;
    const frame = window.requestAnimationFrame(() => {
      const goal = bar.current?.getBoundingClientRect();
      if (!goal) return;
      const pressed = press.current;
      const tile = document.querySelector("[data-points-tile]")?.getBoundingClientRect();
      const from = reward.source === "mission" && pressed && Date.now() - pressed.at < PRESS_MS ? pressed
        : tile && tile.bottom > 0 && tile.top < window.innerHeight ? { x: tile.left + 32, y: tile.bottom - 28 }
          : { x: window.innerWidth / 2, y: window.innerHeight - 60 };
      setFlight({ id: reward.id, left: from.x - 6, top: from.y - 6,
        x: goal.left + goal.width / 2 - from.x, y: goal.top + goal.height / 2 - from.y });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [reward, bar]);
  return flight;
}

type ClipperHeaderProps = { id: string; name: string; points: number };

export function ClipperHeader({ id, name, points: initial }: ClipperHeaderProps) {
  const { current, next, points } = useRewards(id, initial);
  const path = usePathname();
  const reduced = useReducedMotion();
  const bar = useRef<HTMLDivElement>(null);
  const flight = useFlight(current, bar);
  const level = levelProgress(points);
  const bonus = current?.kind === "points" ? current : null;

  const rank = useRef(level.index);
  useEffect(() => {
    if (level.index > rank.current) void celebrate();
    rank.current = level.index;
  }, [level.index]);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-bg/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-6 px-4 sm:px-8">
          <nav aria-label="Principal" className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto [scrollbar-width:none] sm:gap-5">
            <Link href="/campanii" className="hidden text-lg font-bold tracking-tight sm:block">Clipescu</Link>
            {LINKS.map(({ href, label }) => {
              const here = href === "/campanii" ? path.startsWith(href) : path === href;
              return (
                <Link key={href} href={href} aria-current={here ? "page" : undefined}
                  className={cn("flex min-h-11 items-center text-sm transition-colors hover:text-text", here ? "font-semibold text-text" : "text-muted")}>
                  {label}
                </Link>
              );
            })}
          </nav>
          <form action={signOut} className="order-2 md:order-3">
            <Button type="submit" variant="ghost" size="icon" aria-label={"Ieși din contul " + name}><LogOut aria-hidden /></Button>
          </form>
          <div className="order-3 w-full pb-2.5 md:order-2 md:w-80 md:py-2">
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <AnimatePresence mode="wait" initial={false}>
                <motion.strong key={level.level} variants={reduced ? pageFade : levelUp} initial="hidden" animate="show" exit="exit"
                  className="inline-block text-sm text-primary">{levelName(level.level)}</motion.strong>
              </AnimatePresence>
              <span className="min-w-0 flex-1 truncate text-right tabular-nums">
                <AnimatePresence mode="wait" initial={false}>
                  {bonus ? (
                    <motion.span key={bonus.id} role="status" variants={reduced ? pageFade : bonusLine} initial="hidden" animate="show" exit="exit"
                      className="font-semibold text-primary">+{bonus.points.toLocaleString("ro-RO")} {bonus.label}</motion.span>
                  ) : (
                    <motion.span key="total" variants={pageFade} initial="hidden" animate="show" exit="exit" className="text-muted">
                      <CountUp value={points} className="font-semibold text-text" /> pct.
                      {level.next && ` · încă ${level.remaining.toLocaleString("ro-RO")} până la ${levelName(level.next)}`}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            </div>
            <motion.div ref={bar} className="mt-1" variants={barPulse} animate={bonus && !reduced ? "pulse" : "idle"}>
              <Progress aria-label={`Progresul nivelului ${levelName(level.level)}`} value={level.percent} />
            </motion.div>
          </div>
        </div>
      </header>
      {bonus && !reduced && flight?.id === bonus.id && createPortal(
        Array.from({ length: DOTS }, (_, index) => (
          <motion.span key={bonus.id + index} aria-hidden custom={{ x: flight.x, y: flight.y, index }} variants={pointsFlight}
            initial="hidden" animate="show" style={{ left: flight.left, top: flight.top }}
            className="pointer-events-none fixed z-40 size-3 rounded-full bg-primary shadow-[0_0_16px_var(--color-primary)]" />
        )), document.body)}
      <AnimatePresence>
        {current?.kind === "achievement" && <Unlock key={current.id} reward={current} onClose={next} />}
      </AnimatePresence>
    </>
  );
}

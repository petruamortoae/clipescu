"use client";

import { LogOut, Volume2, VolumeX } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { CountUp } from "@/components/ui/count-up";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/components/ui/toast";
import { barPulse, levelUp, pageFade, pointsFlight } from "@/lib/motion/presets";
import { levelName, levelProgress } from "@/lib/points/rules";
import { playSound, setSound, useSound } from "@/lib/sound";
import { signOut } from "@/lib/supabase/sign-out";
import { cn } from "@/lib/utils";
import { LevelUp, Unlock } from "./unlock";
import { useRewards, type Reward } from "./use-rewards";

const LINKS = [
  { href: "/panou", label: "Panou" }, { href: "/campanii", label: "Campanii" },
  { href: "/recompense", label: "Recompense" }, { href: "/panou/profil", label: "Profil" },
];
const DOTS = 6;
/** The points of a mission that come this soon after a press fly from the place that was pressed. */
const PRESS_MS = 8000;

/** The dots start at the button just pressed, at the clip just approved, at the points tile, or at the bottom of the screen. */
function useFlight(reward: Reward | null, bar: RefObject<HTMLDivElement | null>) {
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
      const tile = (document.querySelector("[data-points-source]") ?? document.querySelector("[data-points-tile]"))?.getBoundingClientRect();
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

/** Every reward has a sound. The small ones are toasts in the corner, at most three at once. */
function useAnnouncement(reward: Reward | null) {
  const router = useRouter();
  useEffect(() => {
    if (!reward) return;
    playSound(reward.kind === "points" ? "points" : reward.kind === "level" ? "level" : "unlock");
    if (reward.kind === "points") {
      toast(`+${reward.points.toLocaleString("ro-RO")} puncte`, { id: reward.key, description: reward.label });
    } else if (reward.kind === "accepted") {
      const { campaign, title } = reward;
      toast.success("Cererea ta a fost acceptată", {
        id: reward.key, description: title, duration: 8000,
        action: { label: "Vezi campania", onClick: () => router.push("/campanii/" + campaign) },
      });
    }
  }, [reward, router]);
}

type ClipperHeaderProps = { id: string; name: string; points: number };

export function ClipperHeader({ id, name, points: initial }: ClipperHeaderProps) {
  const { current, next, points, skipAll } = useRewards(id, initial);
  useAnnouncement(current);
  const sound = useSound();
  const path = usePathname();
  const reduced = useReducedMotion();
  const bar = useRef<HTMLDivElement>(null);
  const flight = useFlight(current, bar);
  const level = levelProgress(points);
  const bonus = current?.kind === "points" ? current : null;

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
          <form action={signOut} className="order-2 lg:order-3">
            <Button type="submit" variant="ghost" size="icon" aria-label={"Ieși din contul " + name}><LogOut aria-hidden /></Button>
          </form>
          <div className="order-3 flex w-full items-center gap-2 pb-1.5 lg:order-2 lg:w-96 lg:py-1.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.strong key={level.level} variants={reduced ? pageFade : levelUp} initial="hidden" animate="show" exit="exit"
                    className="inline-block text-sm text-primary">{levelName(level.level)}</motion.strong>
                </AnimatePresence>
                <span className="min-w-0 truncate text-muted tabular-nums">
                  <CountUp value={points} className="font-semibold text-text" /> pct.
                  {level.next && ` · încă ${level.remaining.toLocaleString("ro-RO")} până la ${levelName(level.next)}`}
                </span>
              </div>
              <motion.div ref={bar} className="mt-1" variants={barPulse} animate={bonus && !reduced ? "pulse" : "idle"}>
                <Progress aria-label={`Progresul nivelului ${levelName(level.level)}`} value={level.percent} />
              </motion.div>
            </div>
            <Button variant="ghost" size="icon" aria-pressed={sound} aria-label="Sunete" title={sound ? "Oprește sunetele" : "Pornește sunetele"}
              onClick={() => setSound(!sound)} className={cn("-mr-3 lg:mr-0", !sound && "text-muted")}>
              {sound ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}
            </Button>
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
        {current?.kind === "achievement" && <Unlock key={current.id} reward={current} onClose={next} onSkipAll={skipAll} />}
        {current?.kind === "level" && <LevelUp key={current.id} reward={current} name={name} onClose={next} onSkipAll={skipAll} />}
      </AnimatePresence>
    </>
  );
}

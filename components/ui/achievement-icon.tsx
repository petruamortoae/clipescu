import { CalendarCheck, Flame, Lightbulb, LockKeyhole, Medal, Rocket, Scissors,
  ShieldCheck, Target, Trophy, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Tables } from "@/types/database";

export type AchievementIconProps = {
  achievement: Tables<"achievements">;
  unlocked?: boolean;
  className?: string;
};

const icons: Record<string, LucideIcon> = {
  Scissors, Target, Lightbulb, Flame, Rocket, CalendarCheck, Medal, Trophy, ShieldCheck, Users,
};

export function AchievementIcon({ achievement, unlocked = true, className }: AchievementIconProps) {
  const Icon = icons[achievement.icon] ?? Medal;
  const text = achievement.title + " · " + achievement.description;
  return (
    <span role="img" aria-label={(unlocked ? "Deblocat. " : "Blocat. ") + text} title={text} tabIndex={0}
      className={cn("group/award relative inline-flex size-10 shrink-0 items-center justify-center rounded-full border outline-offset-4",
        unlocked ? "border-primary/40 bg-primary/10 text-primary" : "border-border bg-bg text-muted grayscale", className)}>
      <Icon aria-hidden className="size-[55%]" />
      {!unlocked && <LockKeyhole aria-hidden className="absolute right-0 bottom-0 size-[32%] rounded-full bg-surface p-0.5" />}
      <span aria-hidden className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden w-40 -translate-x-1/2 rounded-xl border border-border bg-bg px-3 py-2 text-center text-xs font-normal whitespace-normal text-text shadow-xl group-hover/award:block group-focus/award:block">
        <strong className="block">{achievement.title}</strong>{achievement.description}
      </span>
    </span>
  );
}

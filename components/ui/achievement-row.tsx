import type { Tables } from "@/types/database";
import { cn } from "@/lib/utils";
import { AchievementIcon } from "./achievement-icon";

export type AchievementRowProps = {
  achievements: Tables<"achievements">[];
  max?: number;
  className?: string;
};

export function AchievementRow({ achievements, max = 5, className }: AchievementRowProps) {
  if (!achievements.length) return null;
  const ordered = [...achievements].sort((a, b) => a.sort - b.sort);
  const visible = ordered.slice(0, Math.max(0, max));
  const extra = ordered.slice(visible.length);
  return (
    <span role="group" aria-label="Achievements" className={cn("inline-flex flex-wrap items-center gap-1", className)}>
      {visible.map((achievement) => (
        <AchievementIcon key={achievement.code} achievement={achievement} className="size-7" />
      ))}
      {extra.length > 0 && (
        <span className="px-1 text-xs font-semibold text-muted" title={extra.map((item) => item.title).join(", ")}>
          +{extra.length}
        </span>
      )}
    </span>
  );
}

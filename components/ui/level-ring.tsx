import Image from "next/image";
import { cn } from "@/lib/utils";

const COLORS: Record<string, string> = {
  Bronz: "var(--color-level-bronz)", Argint: "var(--color-level-argint)",
  Aur: "var(--color-level-aur)", Platina: "var(--color-level-platina)",
};

type LevelRingProps = {
  name: string;
  level: string;
  /** 0 to 100, the way to the next level. */
  percent: number;
  avatar?: string | null;
  className?: string;
};

/** A clipper's picture in a frame with the colour of the level. The frame fills up. */
export function LevelRing({ name, level, percent, avatar, className }: LevelRingProps) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => [...part][0]).join("").toLocaleUpperCase("ro");
  const color = COLORS[level] ?? COLORS.Bronz;
  return (
    <span aria-hidden className={cn("@container relative inline-grid size-16 shrink-0 place-items-center", className)}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90">
        <circle cx="50" cy="50" r="46" fill="none" strokeWidth="6" stroke="var(--color-border)" />
        <circle cx="50" cy="50" r="46" fill="none" strokeWidth="6" stroke={color} strokeLinecap="round" pathLength={100}
          className="transition-[stroke-dasharray,stroke] duration-300 ease-out motion-reduce:transition-none"
          strokeDasharray={`${Math.min(100, Math.max(1, percent))} 100`} />
      </svg>
      {avatar ? <Image src={avatar} alt="" width={256} height={256} className="size-[80%] rounded-full object-cover" />
        : <span className="grid size-[80%] place-items-center rounded-full bg-bg text-[30cqw] font-bold transition-colors duration-300" style={{ color }}>{initials}</span>}
    </span>
  );
}

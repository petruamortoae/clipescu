import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { CountUp } from "@/components/ui/count-up";
import { cn } from "@/lib/utils";

type StatTileProps = {
  label: string;
  /** A number counts up in ro-RO format. Anything else is shown as given. */
  value: ReactNode;
  /** Decimals shown when value is a number. Default 0. */
  decimals?: number;
  /** Small line under the value, e.g. "Simulat" or "estimare". */
  hint?: ReactNode;
  icon?: LucideIcon;
  className?: string;
};

function StatTile({ label, value, decimals, hint, icon: Icon, className }: StatTileProps) {
  return (
    <div
      data-slot="stat-tile"
      className={cn("flex flex-col gap-1 rounded-card border border-border bg-surface p-5", className)}
    >
      <div className="flex items-center justify-between gap-2 text-sm text-muted">
        <span>{label}</span>
        {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
      </div>
      <div className="font-heading text-3xl font-bold tabular-nums">
        {typeof value === "number" ? <CountUp value={value} decimals={decimals} /> : value}
      </div>
      {hint && <div className="text-xs text-muted">{hint}</div>}
    </div>
  );
}

export { StatTile };

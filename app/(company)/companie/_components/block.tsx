import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type BlockProps = {
  title: string;
  /** What to do with the numbers, or how to read them. */
  hint?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
};

/** One question and its answer on an analytics page. */
export function Block({ title, hint, action, className, children }: BlockProps) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-5", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
          {hint && <p className="max-w-2xl text-muted">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function DemoNote() {
  if (process.env.DEMO_MODE !== "true") return null;
  return <p className="text-sm text-muted">Date demo</p>;
}

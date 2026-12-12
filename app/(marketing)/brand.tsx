import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const container = "mx-auto w-full max-w-[86.25rem] px-4 sm:px-8";
export const heading = "text-[clamp(2.6rem,5.6vw,5.5rem)] leading-none font-extrabold tracking-[-0.04em] [word-spacing:0.07em] text-balance";

const numbers = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 2 });

/** Romanian puts "de" after 20 to 100, 120 to 200 and so on. */
export const takesDe = (value: number) => value > 0 && (value % 100 >= 20 || value % 100 === 0);

/** "10 lei", "3.000 de clipuri". Lives here because the one in campaign-card only works in the browser. */
export function quantity(value: number, singular: string, plural: string) {
  return numbers.format(value) + (takesDe(value) ? " de " : " ") + (value === 1 ? singular : plural);
}

/** Round toggle button on dark backgrounds. Use with aria-pressed. */
export const pill = "h-10 rounded-pill border border-border px-4 text-sm font-semibold whitespace-nowrap transition-colors " +
  "hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-on-primary";

/** The wordmark with the play sign inside a crop window. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" aria-label="Clipescu, prima pagină"
      className={cn("inline-flex items-center gap-[0.22em] text-2xl leading-none font-extrabold tracking-[-0.05em] text-primary sm:text-3xl", className)}>
      clipescu
      <svg aria-hidden viewBox="0 0 30 34" className="h-[0.95em] w-auto translate-y-[0.06em]">
        <path d="M1.7 10V1.7H11M1.7 24v8.3H11M20 8.5h8.3V16" fill="none" stroke="currentColor" strokeWidth="3.4" />
        <path d="M10 9.5 23 17 10 24.5Z" fill="currentColor" />
      </svg>
    </Link>
  );
}

/** Small label above a section title. */
export function Kicker({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <p className={cn("flex items-center gap-2.5 text-sm font-semibold tracking-wide", dark ? "text-on-primary" : "text-primary")}>
      <i aria-hidden className={cn("size-2.5 rotate-8", dark ? "bg-on-primary" : "bg-accent")} />
      {children}
    </p>
  );
}

/** A word underlined by one stroke of the brush. */
export function Brushed({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-block">
      {children}
      {/* eslint-disable-next-line @next/next/no-img-element -- a 4 KB stroke that scales with the text */}
      <img src="/landing/pensula.webp" alt="" width={417} height={53}
        className="pointer-events-none absolute -bottom-[0.2em] left-[-3%] h-auto w-[106%] max-w-none" />
    </span>
  );
}

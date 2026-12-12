"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { COUNT_UP } from "@/lib/motion/presets";

type CountUpProps = {
  value: number;
  /** Decimals kept while counting and at the end. */
  decimals?: number;
  className?: string;
};

const format = (value: number, decimals: number) =>
  value.toLocaleString("ro-RO", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

/**
 * Counts from 0 when it first scrolls into view, then from the previous value
 * on every change. The server renders the final number.
 */
export function CountUp({ value, decimals = 0, className }: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(0);
  const inView = useInView(ref, { once: true });
  const reduced = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node || !inView) return;
    if (reduced) {
      shown.current = value;
      node.textContent = format(value, decimals);
      return;
    }
    const controls = animate(shown.current, value, {
      ...COUNT_UP,
      onUpdate(latest) {
        shown.current = latest;
        node.textContent = format(latest, decimals);
      },
    });
    return () => controls.stop();
  }, [value, decimals, inView, reduced]);

  return (
    <span ref={ref} className={className}>
      {format(value, decimals)}
    </span>
  );
}

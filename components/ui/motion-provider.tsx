"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { EASE } from "@/lib/motion/presets";

/** Makes every motion component respect prefers-reduced-motion. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.25, ease: EASE }}>
      {children}
    </MotionConfig>
  );
}

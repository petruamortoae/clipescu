"use client";

import { useEffect } from "react";

/**
 * One listener for the whole app. Writes the pointer position (0 to 1) on the
 * hovered .pointer-light element, so cards can stay Server Components.
 */
export function PointerEffects() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover)").matches) return;
    const onMove = (event: PointerEvent) => {
      const target = (event.target as Element | null)?.closest?.<HTMLElement>(".pointer-light");
      if (!target) return;
      const rect = target.getBoundingClientRect();
      target.style.setProperty("--px", String((event.clientX - rect.left) / rect.width));
      target.style.setProperty("--py", String((event.clientY - rect.top) / rect.height));
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => document.removeEventListener("pointermove", onMove);
  }, []);
  return null;
}

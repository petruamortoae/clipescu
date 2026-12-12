// Shared motion presets, one per row of the table in shared PRD section 23.5.
// Both halves import from here; nobody writes their own timings.
//
//   <motion.div variants={verdictApproved} initial="hidden" animate="show" />
//
// Rules: nothing over 400 ms except the achievement unlock and level up,
// nothing blocks input, lists animate at most MAX_ANIMATED_ITEMS rows.
// Reduced motion is handled by MotionProvider in the root layout.
import type { Transition, Variants } from "motion/react";

export const EASE = [0.2, 0.8, 0.2, 1] as const;
export const SPRING: Transition = { type: "spring", stiffness: 420, damping: 32 };
export const MAX_ANIMATED_ITEMS = 30;

/** Numbers counting up on a tile. Used by CountUp. */
export const COUNT_UP = { duration: 0.4, ease: EASE };

/** Full-screen overlay. Close on tap or after ACHIEVEMENT_MS. */
export const ACHIEVEMENT_MS = 2500;
export const achievementOverlay: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.2, staggerChildren: 0.12, delayChildren: 0.1 } },
  exit: { opacity: 0, transition: { duration: 0.2 } },
};
export const achievementIcon: Variants = {
  hidden: { opacity: 0, scale: 0.2, rotate: -14, filter: "drop-shadow(0 0 0px #c6ff3d)" },
  show: {
    opacity: 1,
    scale: 1,
    rotate: 0,
    filter: "drop-shadow(0 0 32px #c6ff3d)",
    transition: { type: "spring", stiffness: 260, damping: 14 },
  },
};
export const achievementTitle: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } },
};

/** The "+50" chip: floats up from the tile and fades. */
export const pointsChip: Variants = {
  hidden: { opacity: 0, y: 8, scale: 0.8 },
  show: { opacity: [0, 1, 1, 0], y: -36, scale: 1, transition: { duration: 0.4, ease: EASE } },
};

/** Points that fly from their tile into the XP bar. `custom` is the way to go, in pixels. */
export const pointsFlight: Variants = {
  hidden: { opacity: 0, x: 0, y: 0, scale: 0.6 },
  show: ({ x, y, index }: { x: number; y: number; index: number }) => ({
    opacity: [0, 1, 1, 0],
    x: [0, x * 0.45, x],
    y: [0, y * 0.5 - 28, y],
    scale: [0.6, 1.1, 0.5],
    transition: { duration: 0.4, delay: index * 0.04, ease: EASE },
  }),
};
/** The line that says what the points are for. Stays BONUS_MS, then the next one comes. */
export const BONUS_MS = 2500;
export const bonusLine: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};

/** Old level name flips out, the new one flips in. Use with AnimatePresence mode="wait". */
export const levelUp: Variants = {
  hidden: { opacity: 0, rotateX: 90 },
  show: { opacity: 1, rotateX: 0, transition: { duration: 0.45, ease: EASE } },
  exit: { opacity: 0, rotateX: -90, transition: { duration: 0.25 } },
};

/** <motion.tr layout transition={rankChange}> */
export const rankChange: Transition = { layout: SPRING };
/** Put on the row that moved: one flash. */
export const rankFlash: Variants = {
  idle: { backgroundColor: "rgba(198, 255, 61, 0)" },
  flash: {
    backgroundColor: ["rgba(198, 255, 61, 0.28)", "rgba(198, 255, 61, 0)"],
    transition: { duration: 0.4 },
  },
};

/** Put on the check mark's motion.path. */
export const verdictApproved: Variants = {
  hidden: { pathLength: 0, opacity: 0 },
  show: { pathLength: 1, opacity: 1, transition: { duration: 0.35, ease: EASE } },
};
/** Put on the badge: one shake. */
export const verdictRejected: Variants = {
  hidden: { x: 0 },
  show: { x: [0, -7, 7, -4, 4, 0], transition: { duration: 0.36 } },
};

/** The finished clip replaces the .skeleton card. */
export const clipGenerated: Variants = {
  hidden: { opacity: 0, scale: 0.9 },
  show: { opacity: 1, scale: 1, transition: SPRING },
};

/** Lock icon swings open, then the locked area fades in. */
export const lockOpen: Variants = {
  hidden: { rotate: 0, y: 0 },
  show: { rotate: -18, y: -3, transition: { duration: 0.25, ease: EASE } },
};
export const unlockedArea: Variants = {
  hidden: { opacity: 0.25 },
  show: { opacity: 1, transition: { duration: 0.35, delay: 0.05 } },
};

/** Completed mission: a short pulse. The bar itself is the Progress component. */
export const missionComplete: Variants = {
  hidden: { scale: 1 },
  show: { scale: [1, 1.04, 1], transition: { duration: 0.35 } },
};

/** Parent and child of a list or grid that enters together. */
export const list: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.03 } } };
export const listItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } },
};

/** Spread on motion elements that can be pressed. */
export const press = { whileHover: { y: -3 }, whileTap: { scale: 0.97 }, transition: SPRING };

/** Spread on Recharts Bar, Line and Area. "auto" respects reduced motion. */
export const chartDraw = {
  isAnimationActive: "auto",
  animationDuration: 400,
  animationEasing: "ease-out",
} as const;

/** Use the page fade for reduced motion, including effects MotionConfig cannot simplify. */
export const pageFade: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.15, ease: EASE } },
  exit: { opacity: 0, transition: { duration: 0.15, ease: EASE } },
};

/** For a keyed status label inside a layout-enabled badge. */
export const verdictBadge: Variants = {
  hidden: { opacity: 0, scale: 0.92 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.2, ease: EASE } },
  exit: { opacity: 0, scale: 0.96, transition: { duration: 0.12 } },
};

/** Use with the skeleton gradient and no CSS animation. One pass only. */
export const clipShimmer: Variants = {
  hidden: { backgroundPosition: "0% 50%" },
  show: { backgroundPosition: "-200% 50%", transition: { duration: 0.4, ease: "linear" } },
};

/** For custom mission/level fills. The shared Progress component already animates. */
export const progressFill: Variants = {
  hidden: { scaleX: 0, originX: 0 },
  show: (percent: number = 100) => ({
    scaleX: Math.max(0, Math.min(100, percent)) / 100,
    originX: 0,
    transition: { duration: 0.35, ease: EASE },
  }),
};
export const missionCheck = verdictApproved;
export const tabUnderline: Transition = { duration: 0.25, ease: EASE };

/** Stable rank keys preserve layout. Skip layout and color flashes for reduced motion. */
export function rankRow(index: number, moved: boolean, reduced: boolean | null) {
  if (index < 0 || index >= MAX_ANIMATED_ITEMS) return {};
  if (reduced) {
    return moved ? { animate: { opacity: [1, 0.7, 1] }, transition: { duration: 0.25 } } : {};
  }
  return {
    layout: "position" as const,
    initial: false as const,
    animate: moved ? "flash" : "idle",
    variants: rankFlash,
    transition: rankChange,
  };
}

/** Keep the entire entrance within 400 ms even for a long grid. */
export function gridEntrance(count: number, reduced: boolean | null) {
  const animated = Math.max(0, Math.min(count, MAX_ANIMATED_ITEMS));
  const staggerChildren = reduced ? 0 : Math.min(0.03, 0.1 / Math.max(1, animated - 1));
  const parent: Variants = { hidden: {}, show: { transition: { staggerChildren } } };
  return {
    parent,
    item: (index: number) => index >= 0 && index < animated
      ? (reduced ? pageFade : listItem)
      : undefined,
  };
}

/** Confetti for achievements and level up. Does nothing with reduced motion. */
export async function celebrate() {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { default: confetti } = await import("canvas-confetti");
  const colors = ["#c6ff3d", "#7c5cff", "#f5f5f7"];
  // Two tall bursts from the sides, like confetti cannons at a show.
  for (const side of [0, 1]) {
    confetti({
      particleCount: 70,
      angle: side ? 120 : 60,
      spread: 60,
      startVelocity: 55,
      origin: { x: side, y: 0.8 },
      colors,
      zIndex: 100,
    });
  }
}

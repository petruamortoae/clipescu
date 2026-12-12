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

/* Trophies, shared PRD section 26.3. The effects lie over the still drawing: at most 400 ms on a
   tap, at most 2.5 seconds when a tier is reached. `custom` is one of these two. */
export const TROPHY_TAP = { duration: 0.36, delay: 0 };
export const TROPHY_UNLOCK = { duration: 1.5, delay: 0.35 };
type Timing = { duration: number; delay: number };

/** The parent. It only passes "show" on. */
export const trophyLayer: Variants = { hidden: {}, show: {} };
/** Epic: the outline grows and fades, like a wave. */
export const trophyWave: Variants = {
  hidden: { opacity: 0, scale: 1 },
  show: ({ duration, delay, index }: Timing & { index: number }) => ({
    opacity: [0, 0.75, 0], scale: [1, 1.12, 1.34],
    transition: { duration: duration * 0.75, delay: delay + index * duration * 0.25, ease: "easeOut" },
  }),
};
/** One pulse of light through the drawing. Strong for Epic. */
export const trophyGlow: Variants = {
  hidden: { filter: "brightness(1)" },
  show: ({ duration, delay, strong }: Timing & { strong?: boolean }) => ({
    filter: ["brightness(1)", `brightness(${strong ? 1.75 : 1.2})`, "brightness(1)"],
    transition: { duration, delay, ease: "easeInOut" },
  }),
};
/** Legendar: a ray crosses the metal. */
export const trophySweep: Variants = {
  hidden: { x: "-110%" },
  show: ({ duration, delay }: Timing) => ({
    x: ["-110%", "230%"], transition: { duration: duration * 0.7, delay, ease: "easeInOut" },
  }),
};
/** Legendar: the sparks it leaves behind. */
export const trophySpark: Variants = {
  hidden: { opacity: 0, x: 0, y: 0, scale: 0.4 },
  show: ({ duration, delay, index, count }: Timing & { index: number; count: number }) => {
    const angle = (index / count) * 2 * Math.PI + 0.4;
    const reach = 92 + (index % 3) * 26;
    return {
      opacity: [0, 1, 0], x: Math.cos(angle) * reach, y: Math.sin(angle) * reach - 12, scale: [0.4, 1.3, 0.2],
      transition: { duration: duration * 0.6, delay: delay + duration * (0.2 + 0.4 * (index / count)) * (duration > 1 ? 1 : 0.5), ease: "easeOut" },
    };
  },
};
/** Exclusiv: the colours turn once around the wheel. */
export const trophyHue: Variants = {
  hidden: { filter: "hue-rotate(0deg)" },
  show: ({ duration, delay }: Timing) => ({
    filter: ["hue-rotate(0deg)", "hue-rotate(360deg)"], transition: { duration, delay, ease: "easeInOut" },
  }),
};
/** Exclusiv: two copies move apart and come back. */
export const trophySplit: Variants = {
  hidden: { opacity: 0, x: 0 },
  show: ({ duration, delay, side }: Timing & { side: number }) => ({
    opacity: [0, 0.6, 0], x: [0, side * 18, 0], transition: { duration, delay, ease: "easeInOut" },
  }),
};
export const trophyHalo: Variants = {
  hidden: { opacity: 0, scale: 0.6, rotate: 0 },
  show: ({ duration, delay }: Timing) => ({
    opacity: [0, 0.7, 0], scale: [0.6, 1.05, 1.15], rotate: 120, transition: { duration, delay, ease: "easeInOut" },
  }),
};

/** The card around an unlocked trophy turns over and stays. The icon on it does not move. */
export const trophyCard: Variants = {
  hidden: { opacity: 0, rotateY: -90, scale: 0.9 },
  show: { opacity: 1, rotateY: 0, scale: 1, transition: { duration: 0.35, ease: EASE } },
};

/** Full-screen overlay. Close on tap or after ACHIEVEMENT_MS. */
export const ACHIEVEMENT_MS = 2500;
export const achievementOverlay: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.2, staggerChildren: 0.12, delayChildren: 0.1 } },
  exit: { opacity: 0, transition: { duration: 0.2 } },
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
/** The flight and the pulse of the bar. Then the next points can start. */
export const POINTS_MS = 700;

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

/** Put on the card of a clip that was just approved: one green glow. */
export const approvedGlow: Variants = {
  hidden: { boxShadow: "0 0 0 0 rgba(43, 214, 123, 0)" },
  show: {
    boxShadow: ["0 0 0 0 rgba(43, 214, 123, 0)", "0 0 36px 4px rgba(43, 214, 123, 0.55)", "0 0 0 0 rgba(43, 214, 123, 0)"],
    transition: { duration: 0.4 },
  },
};
/** The reason of a rejection slides open. Needs overflow-hidden. */
export const reasonOpen: Variants = {
  hidden: { height: 0, opacity: 0 },
  show: { height: "auto", opacity: 1, transition: { duration: 0.3, ease: EASE } },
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

/** One band of light over the area that just opened. Needs a relative parent with overflow-hidden. */
export const unlockSweep: Variants = {
  hidden: { x: "-110%" },
  show: { x: "110%", transition: { duration: 0.4, ease: EASE } },
};

/** The flame, when today's clip is in. */
export const flamePulse: Variants = {
  hidden: { scale: 1 },
  show: { scale: [1, 1.35, 1], transition: { duration: 0.4, ease: EASE } },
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

/** The XP bar when the points arrive: one short pulse. */
export const barPulse: Variants = {
  idle: { scale: 1 },
  pulse: { scale: [1, 1.06, 1], transition: { duration: 0.3 } },
};

/** The level card: the new level grows out of the old one. */
export const levelCard: Variants = {
  hidden: { opacity: 0, scale: 0.6 },
  show: { opacity: 1, scale: 1, transition: { type: "spring", stiffness: 260, damping: 18 } },
};

/** Confetti for achievements and level up. Does nothing with reduced motion. */
export async function celebrate({ colors = ["#c6ff3d", "#7c5cff", "#f5f5f7"], amount = 70 } = {}) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const { default: confetti } = await import("canvas-confetti");
  // Two tall bursts from the sides, like confetti cannons at a show.
  for (const side of [0, 1]) {
    confetti({
      particleCount: amount,
      angle: side ? 120 : 60,
      spread: 60,
      startVelocity: 55,
      origin: { x: side, y: 0.8 },
      colors,
      zIndex: 100,
    });
  }
}

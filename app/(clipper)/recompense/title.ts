import { levels } from "@/lib/points/rules";

// Keep custom campaign titles as entered. Only localize the original demo reward.
export function rewardTitle(title: string): string {
  return title === "Abonament complet și meet and greet"
    ? "Abonament complet și întâlnire cu artistul"
    : title;
}

/**
 * The points a clipper must have for a reward: the higher of the level floor and the
 * reward's own points. Points are a threshold and are never spent (shared PRD, sections 16
 * and 27: levels follow total points, no rule takes points for a reward). The page shows
 * this value and the claim action enforces it. Null for a level that does not exist.
 */
export function rewardThreshold(minLevel: string, points: number): number | null {
  const level = levels.find((item) => item.name === minLevel.replace("ă", "a"));
  return level ? Math.max(level.min, points) : null;
}

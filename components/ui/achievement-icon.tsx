// Placeholder. Owner: Alex (PRD 03, A3.9, shared PRD section 23.3).
// The props are what Petru's pages code against; Alex fills in the body.
import type { Tables } from "@/types/database";

export type AchievementIconProps = {
  achievement: Tables<"achievements">;
  /** Locked achievements are greyed out, with the objective in the tooltip. */
  unlocked?: boolean;
  className?: string;
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function AchievementIcon(props: AchievementIconProps) {
  return null;
}

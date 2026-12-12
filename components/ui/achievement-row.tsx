// Placeholder. Owner: Alex (PRD 03, A3.9, shared PRD section 23.3).
// The props are what Petru's pages code against; Alex fills in the body.
import type { Tables } from "@/types/database";

export type AchievementRowProps = {
  /** The clipper's unlocked achievements. */
  achievements: Tables<"achievements">[];
  /** Icons shown before the "+N" count. Default 5. The leaderboard passes 3. */
  max?: number;
  className?: string;
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function AchievementRow(props: AchievementRowProps) {
  return null;
}

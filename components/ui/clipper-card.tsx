import Link from "next/link";
import type { ReactNode } from "react";
import { AchievementRow, type HeldTrophy } from "@/components/ui/achievement-row";
import { Card } from "@/components/ui/card";
import { count } from "@/lib/analytics/labels";
import { levelName } from "@/lib/points/rules";
import { LevelRing } from "./level-ring";

type ClipperCardProps = {
  clipper: {
    id: string; name: string; avatar: string | null; level: string; levelPercent: number; points: number;
    score: number | null; featured: HeldTrophy[]; trophies: HeldTrophy[];
  };
  /** Next to the score, on a page that compares clippers. */
  facts?: { label: string; value: string }[];
  /** A note, buttons. */
  children?: ReactNode;
};

/** One clipper, for the dashboard and the applicants. The card opens the profile. */
export function ClipperCard({ clipper, facts = [], children }: ClipperCardProps) {
  const numbers = [
    { label: "Puncte", value: count(clipper.points) },
    { label: "Scor superfan", value: clipper.score === null ? "–" : count(clipper.score) },
    ...facts,
  ];
  return (
    <Card className="pointer-light relative h-full">
      {/* static: the link of the card has to reach over both parts. */}
      <div className="static flex items-center gap-4">
        <LevelRing name={clipper.name} level={clipper.level} percent={clipper.levelPercent} avatar={clipper.avatar} />
        <div className="min-w-0 flex-1">
          {/* The whole card is the link. What can be pressed on its own lies above it. */}
          <Link href={"/clipper/" + clipper.id}
            className="text-lg font-semibold wrap-anywhere after:absolute after:inset-0 after:rounded-card">{clipper.name}</Link>
          <p className="text-sm text-muted">{levelName(clipper.level)}</p>
        </div>
      </div>
      <dl className="static flex flex-wrap gap-x-8 gap-y-3">
        {numbers.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-lg font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="relative z-1 mt-auto flex min-h-8 w-fit items-center gap-3">
        <AchievementRow achievements={clipper.featured} max={3} />
        <span className="text-sm text-muted">{clipper.trophies.length} din 14 Achievements</span>
      </div>
      {children && <div className="relative z-1 flex flex-col gap-4">{children}</div>}
    </Card>
  );
}

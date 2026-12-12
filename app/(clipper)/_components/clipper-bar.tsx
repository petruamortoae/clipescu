import { rows } from "@/lib/points/activity";
import type { getSession, Viewer } from "../campanii/data";
import { ClipperHeader } from "./clipper-header";

type ClipperBarProps = { db: Awaited<ReturnType<typeof getSession>>["db"]; viewer: NonNullable<Viewer> };

/** The XP bar with the current points. Also above the leaderboard, which is outside the clipper pages. */
export async function ClipperBar({ db, viewer }: ClipperBarProps) {
  const points = rows(await db.from("clipper_stats").select("points").eq("clipper_id", viewer.id))
    .reduce((sum, row) => sum + row.points, 0);
  return <ClipperHeader key={viewer.id} id={viewer.id} name={viewer.display_name} points={points} />;
}

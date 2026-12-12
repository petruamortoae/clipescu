import { rows } from "@/lib/points/activity";
import { ClipperHeader } from "./_components/clipper-header";
import { getSession } from "./campanii/data";

/** Section 25.4: the XP bar and the queue of rewards stay on every page of a clipper. */
export default async function ClipperLayout({ children }: LayoutProps<"/">) {
  const { db, viewer } = await getSession();
  if (viewer?.role !== "clipper") return children;
  const points = rows(await db.from("clipper_stats").select("points").eq("clipper_id", viewer.id))
    .reduce((sum, row) => sum + row.points, 0);
  return (
    <>
      <ClipperHeader key={viewer.id} id={viewer.id} name={viewer.display_name} points={points} />
      {children}
    </>
  );
}

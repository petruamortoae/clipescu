import Link from "next/link";
import { CompanyHeader } from "@/app/(company)/companie/_components/company-header";
import { Button } from "@/components/ui/button";
import { rows } from "@/lib/points/activity";
import { ClipperHeader } from "./_components/clipper-header";
import { getSession } from "./campanii/data";

/**
 * Section 25.4: the XP bar and the queue of rewards stay on every page of a clipper. Campaigns
 * and profiles are also open to companies and to visitors, who get their own header.
 */
export default async function ClipperLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <Header />
      {children}
    </>
  );
}

async function Header() {
  const { db, viewer } = await getSession();
  if (!viewer) {
    return (
      <header className="border-b border-border">
        <nav aria-label="Principal" className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-2 sm:px-8">
          <Link href="/" className="text-lg font-bold tracking-tight">Clipescu</Link>
          <div className="flex items-center gap-5">
            <Link href="/campanii" className="flex min-h-11 items-center text-sm text-muted transition-colors hover:text-text">Campanii</Link>
            <Button asChild size="sm" variant="secondary"><Link href="/login">Intră în cont</Link></Button>
          </div>
        </nav>
      </header>
    );
  }
  if (viewer.role !== "clipper") return <CompanyHeader role={viewer.role} name={viewer.display_name} />;
  const points = rows(await db.from("clipper_stats").select("points").eq("clipper_id", viewer.id))
    .reduce((sum, row) => sum + row.points, 0);
  return <ClipperHeader key={viewer.id} id={viewer.id} name={viewer.display_name} points={points} />;
}

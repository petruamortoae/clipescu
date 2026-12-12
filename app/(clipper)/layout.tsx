import Link from "next/link";
import { Suspense } from "react";
import { CompanyHeader } from "@/app/(company)/companie/_components/company-header";
import { ClipperBar } from "./_components/clipper-bar";
import { LoginLink } from "./_components/login-link";
import { getSession } from "./campanii/data";

/**
 * Section 25.4: the XP bar and the queue of rewards stay on every page of a clipper. Campaigns
 * and profiles are also open to companies and to visitors, who get their own header.
 */
export default async function ClipperLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {/* The header reads the session and its own data: the page's loading screen does not wait for it. */}
      <Suspense fallback={<div className="h-14 border-b border-border" />}>
        <Header />
      </Suspense>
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
            <LoginLink />
          </div>
        </nav>
      </header>
    );
  }
  if (viewer.role !== "clipper") return <CompanyHeader role={viewer.role} name={viewer.display_name} />;
  return <ClipperBar db={db} viewer={viewer} />;
}

import Link from "next/link";
import { Clapperboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { createClient } from "@/lib/supabase/server";
import { getCampaigns, getMyMemberships, getViewer } from "./data";
import { Marketplace } from "./marketplace";

export const metadata = { title: "Campanii active" };

export default async function CampaignsPage() {
  const db = await createClient();
  const [campaigns, viewer] = await Promise.all([getCampaigns(db), getViewer(db)]);
  const memberships = await getMyMemberships(db, viewer, campaigns);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-8 sm:py-12">
      <nav aria-label="Principal" className="flex items-center justify-between gap-4">
        <Link href="/" className="text-xl font-bold tracking-tight">Clipescu</Link>
        {viewer?.role === "clipper" ? (
          <Button asChild size="sm" variant="secondary"><Link href="/panou">Panoul meu</Link></Button>
        ) : viewer ? (
          <span className="truncate text-sm text-muted">{viewer.display_name}</span>
        ) : (
          <Button asChild size="sm" variant="secondary"><Link href="/login">Intră în cont</Link></Button>
        )}
      </nav>
      <PageHeader title="Campanii active" description="Alege o campanie și vezi cât câștigi pentru fiecare clip." />
      {campaigns.length ? (
        <Marketplace campaigns={campaigns} memberships={memberships}
          canParticipate={!viewer || viewer.role === "clipper"} />
      ) : (
        <EmptyState icon={Clapperboard} title="Nicio campanie activă acum. Revino în curând." />
      )}
    </main>
  );
}

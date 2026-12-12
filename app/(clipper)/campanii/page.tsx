import { Clapperboard } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getCampaigns, getMyMemberships, getSession } from "./data";
import { Marketplace } from "./marketplace";

export const metadata = { title: "Campanii active" };

export default async function CampaignsPage() {
  const { db, viewer } = await getSession();
  const campaigns = await getCampaigns(db);
  const memberships = await getMyMemberships(db, viewer, campaigns);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-8 sm:py-12">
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

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { createClient } from "@/lib/supabase/server";
import { CampaignCard } from "../campaign-card";
import { getCampaignDetails, getCampaigns, getViewer, rowId } from "../data";
import { CampaignTabs } from "./campaign-tabs";
import { Membership } from "./membership";

export const metadata = { title: "Campanie" };

export default async function CampaignPage({ params }: PageProps<"/campanii/[id]">) {
  const { id } = await params;
  if (!rowId.safeParse(id).success) notFound();
  const db = await createClient();
  const [[campaign], viewer] = await Promise.all([getCampaigns(db, id), getViewer(db)]);
  if (!campaign) notFound();
  const details = await getCampaignDetails(db, id, viewer);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
      <Link className="inline-flex items-center gap-2 text-sm text-muted hover:text-text" href="/campanii">
        <ArrowLeft size={16} aria-hidden /> Toate campaniile
      </Link>
      <PageHeader title={campaign.title} description={campaign.description} className="wrap-anywhere" />
      <CampaignCard campaign={campaign} header />
      <Membership campaign={campaign} viewer={viewer} status={details.status} />
      {details.aboveMedian && (
        <p className="flex items-center gap-3 rounded-card border border-primary/40 bg-primary/10 px-5 py-4 font-medium">
          <TrendingUp aria-hidden className="shrink-0 text-primary" />
          Ești peste media campaniei. La final primești +25% la puncte.
        </p>
      )}
      <CampaignTabs campaign={campaign} details={details} />
    </main>
  );
}

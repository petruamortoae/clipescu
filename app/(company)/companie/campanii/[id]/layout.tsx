import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { requireCampaign } from "../../_lib/access";
import { CampaignNav } from "./_components/campaign-nav";

// A layout does not run again on every navigation, so each page checks access too.
export default async function CampaignLayout({
  params,
  children,
}: LayoutProps<"/companie/campanii/[id]">) {
  const { id } = await params;
  const { campaign } = await requireCampaign(id);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8">
      <div className="flex flex-col gap-4">
        <Link
          href="/companie"
          className="flex min-h-11 w-fit items-center gap-2 text-sm text-muted transition-colors hover:text-text"
        >
          <ArrowLeft aria-hidden className="size-4" />
          Campanii
        </Link>
        <PageHeader
          title={campaign.title}
          description={`${campaign.artist_name}, cod ${campaign.code}`}
          actions={<StatusBadge status={campaign.status} />}
        />
        <CampaignNav campaignId={campaign.id} />
      </div>
      {children}
    </main>
  );
}

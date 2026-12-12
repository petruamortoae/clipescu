import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { requireCampaign } from "../../../_lib/access";
import { loadSources } from "./data";
import { MaterialView } from "./material-view";

export const metadata: Metadata = { title: "Material" };

export default async function MaterialPage({
  params,
}: PageProps<"/companie/campanii/[id]/material">) {
  const { id } = await params;
  const { supabase, campaign } = await requireCampaign(id);
  const sources = await loadSources(supabase, campaign.id);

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
          description="Un material lung intră. Clipuri gata de postat ies."
          actions={<StatusBadge status={campaign.status} />}
        />
      </div>
      <MaterialView campaignId={campaign.id} initialSources={sources} />
    </main>
  );
}

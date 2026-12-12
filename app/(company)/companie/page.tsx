import { ArrowRight, Clapperboard, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { getCampaigns, type CampaignData } from "@/lib/analytics/aggregate";
import { ron } from "@/lib/analytics/labels";
import { LiveRefresh } from "./_components/live-refresh";
import { companyScope, requireStaff } from "./_lib/access";

export const metadata: Metadata = { title: "Campanii" };

/** Where the next step of a campaign is. */
const NEXT: Record<CampaignData["status"], { path: string; label: string }> = {
  draft: { path: "material", label: "Încarcă material" },
  library_review: { path: "biblioteca", label: "Aprobă clipurile" },
  live: { path: "scor", label: "Vezi scorul" },
  ended: { path: "scor", label: "Vezi scorul" },
};

// P4.11
export default async function CompanyPage() {
  const { supabase, profile } = await requireStaff();
  const campaigns = await getCampaigns(supabase, companyScope(profile));
  const create = profile.company_id && (
    <Button asChild>
      <Link href="/companie/campanii/nou">
        <Plus aria-hidden />
        Campanie nouă
      </Link>
    </Button>
  );

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8">
      <LiveRefresh />
      <PageHeader
        title="Campanii"
        description="Urci filmarea o singură dată. Clipurile se taie singure."
        actions={create}
      />
      {campaigns.length === 0 ? (
        <EmptyState icon={Clapperboard} title="Nu ai nicio campanie încă." action={create} />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((campaign) => {
            const budget = Number(campaign.budget_ron);
            const next = NEXT[campaign.status];
            return (
              <li key={campaign.id} className="flex">
                <Card className="flex-1">
                  <div className="flex items-center justify-between gap-3">
                    <StatusBadge status={campaign.status} />
                    <span className="text-sm text-muted">{campaign.code}</span>
                  </div>
                  <CardHeader>
                    <CardTitle>{campaign.title}</CardTitle>
                    <CardDescription>{campaign.artist_name}</CardDescription>
                  </CardHeader>
                  <div className="mt-auto flex flex-col gap-2 text-sm">
                    <div className="flex justify-between gap-3 tabular-nums">
                      <span>{ron(campaign.spend)}</span>
                      <span className="text-muted">din {ron(budget)}</span>
                    </div>
                    <Progress
                      aria-label="Buget cheltuit"
                      value={budget ? (campaign.spend / budget) * 100 : 0}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm font-medium">
                    <Link
                      href={`/companie/campanii/${campaign.id}/${next.path}`}
                      className="flex min-h-11 items-center gap-2 text-primary underline-offset-4 hover:underline"
                    >
                      {next.label}
                      <ArrowRight aria-hidden className="size-4" />
                    </Link>
                    {campaign.clips.length > 0 && (
                      <Link
                        href={`/companie/artisti/${campaign.artist_slug}`}
                        className="flex min-h-11 items-center text-muted transition-colors hover:text-text"
                      >
                        Ce merge la artist
                      </Link>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

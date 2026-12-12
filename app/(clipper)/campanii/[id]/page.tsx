import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Flag, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { CampaignCard } from "../campaign-card";
import { campaignName, getCampaignDetails, getCampaigns, getSession, rowId } from "../data";
import { CampaignActivity } from "./activity";
import { BriefCard } from "./brief-card";
import { CampaignTabs, Standings } from "./campaign-tabs";
import { Membership } from "./membership";

export async function generateMetadata({ params }: PageProps<"/campanii/[id]">): Promise<Metadata> {
  const [{ id }, { db }] = await Promise.all([params, getSession()]);
  const campaign = await campaignName(db, "id", id);
  return campaign ? { title: campaign.title, description: campaign.description || undefined } : { title: "Campanie" };
}

export default async function CampaignPage({ params }: PageProps<"/campanii/[id]">) {
  const { id } = await params;
  if (!rowId.safeParse(id).success) notFound();
  const { db, viewer } = await getSession();
  const [campaign] = await getCampaigns(db, id);
  if (!campaign) notFound();
  const details = await getCampaignDetails(db, id, viewer);
  const ended = campaign.status === "ended";
  const settled = details.standings.some((row) => row.final_rank !== null);
  const own = details.standings.find((row) => row.clipper_id === details.clipperId);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
      <Link className="inline-flex items-center gap-2 text-sm text-muted hover:text-text" href="/campanii">
        <ArrowLeft size={16} aria-hidden /> Toate campaniile
      </Link>
      <PageHeader title={campaign.title} description={campaign.description} className="wrap-anywhere" />
      <CampaignActivity campaignId={campaign.id} details={details} />
      <CampaignCard campaign={campaign} header />
      {!ended && <BriefCard campaignId={campaign.id} artist={campaign.artist_name} />}
      {ended ? (
        <>
          <Card className="flex-row flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Flag aria-hidden className="shrink-0 text-primary" />
              <div>
                <h2 className="text-xl font-bold">Campanie încheiată</h2>
                <p className="text-muted">
                  {own?.final_rank ? `Ai terminat pe locul ${own.final_rank}.` : settled ? "Locurile de mai jos sunt finale." : "Se calculează locurile finale."}
                </p>
              </div>
            </div>
            <Button asChild variant="secondary"><Link href="/campanii">Vezi campaniile active</Link></Button>
          </Card>
          <section className="space-y-4">
            <h2 className="text-2xl font-bold tracking-tight">{settled ? "Clasament final" : "Clasament"}</h2>
            <Standings rows={details.standings} />
          </section>
        </>
      ) : <Membership campaign={campaign} viewer={viewer} status={details.status} />}
      {!ended && details.aboveMedian && (
        <p className="flex items-center gap-3 rounded-card border border-primary/40 bg-primary/10 px-5 py-4 font-medium">
          <TrendingUp aria-hidden className="shrink-0 text-primary" />
          Scorul tău Superfan este peste mediana campaniei. Dacă rămâne așa până la final, primești un bonus
          de 25% din punctele strânse aici din vizualizări, clipuri aprobate din prima și clipuri valide.
        </p>
      )}
      {!ended && <CampaignTabs campaign={campaign} details={details} demo={process.env.DEMO_MODE === "true"} />}
    </main>
  );
}

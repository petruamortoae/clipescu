import type { Metadata } from "next";
import Link from "next/link";
import { DemoNote } from "@/app/(company)/companie/_components/block";
import { LiveRefresh } from "@/app/(company)/companie/_components/live-refresh";
import { StatusBadge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCampaigns } from "@/lib/analytics/aggregate";
import { count, resultLabel, ron, signed } from "@/lib/analytics/labels";
import { requireGroup } from "./_lib/access";

export const metadata: Metadata = { title: "Grup" };

// P5.1
export default async function GroupPage() {
  const { supabase } = await requireGroup();
  const [campaigns, companies, clippers, waiting] = await Promise.all([
    getCampaigns(supabase, null),
    supabase.from("companies").select("id, name"),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "clipper"),
    supabase
      .from("submissions")
      .select("id", { count: "exact", head: true })
      .eq("status", "human_review"),
  ]);
  const names = new Map(companies.data?.map(({ id, name }) => [id, name]));
  const views = campaigns.reduce((sum, { verifiedViews }) => sum + verifiedViews, 0);
  const spend = campaigns.reduce((sum, campaign) => sum + campaign.spend, 0);
  const budget = campaigns.reduce((sum, campaign) => sum + Number(campaign.budget_ron), 0);
  const live = campaigns.filter(({ status }) => status === "live").length;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8">
      <LiveRefresh />
      <PageHeader
        title="Tot grupul, dintr-o privire"
        description="Campaniile tuturor companiilor, una sub alta."
        actions={<DemoNote />}
      />
      <section aria-label="Pe scurt" className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <StatTile label="Companii" value={names.size} />
        <StatTile label="Campanii active" value={live} hint={`din ${campaigns.length}`} />
        <StatTile label="Clipperi" value={clippers.count ?? "–"} />
        <StatTile label="Vizualizări" value={views} hint="verificate" />
        <StatTile label="Cheltuit" value={ron(spend)} hint={`din ${ron(budget)}`} className="max-sm:[&_.text-3xl]:text-2xl" />
        <StatTile
          label="De verificat"
          value={waiting.count ?? "–"}
          hint={
            <Link href="/companie/verificare" className="underline underline-offset-4 hover:text-text">
              Deschide lista
            </Link>
          }
        />
      </section>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Campanie</TableHead>
            <TableHead>Companie</TableHead>
            <TableHead>Stare</TableHead>
            <TableHead className="text-right">Clipuri</TableHead>
            <TableHead className="text-right">Vizualizări</TableHead>
            <TableHead className="text-right">Cheltuit</TableHead>
            <TableHead className="text-right">Creștere</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="tabular-nums">
          {campaigns.map((campaign) => (
            <TableRow key={campaign.id}>
              <TableCell className="min-w-52">
                <Link
                  href={`/companie/campanii/${campaign.id}/${campaign.clips.length ? "scor" : "biblioteca"}`}
                  className="flex min-h-11 items-center font-medium underline-offset-4 hover:underline"
                >
                  {campaign.title}
                </Link>
              </TableCell>
              <TableCell className="whitespace-nowrap">{names.get(campaign.company_id)}</TableCell>
              <TableCell>
                <StatusBadge status={campaign.status} />
              </TableCell>
              <TableCell className="text-right">{count(campaign.clips.length)}</TableCell>
              <TableCell className="text-right">{count(campaign.verifiedViews)}</TableCell>
              <TableCell className="text-right whitespace-nowrap">
                {ron(campaign.spend)}{" "}
                <span className="text-muted">din {ron(Number(campaign.budget_ron))}</span>
              </TableCell>
              <TableCell className="text-right whitespace-nowrap">
                {campaign.lift
                  ? `${signed(campaign.lift.percent)} ${resultLabel(campaign.result_label)}`
                  : "–"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </main>
  );
}

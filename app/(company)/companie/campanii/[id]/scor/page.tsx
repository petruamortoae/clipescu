import { ChartNoAxesColumn } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { StatTile } from "@/components/ui/stat-tile";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getCampaignAnalytics, type ClipStats } from "@/lib/analytics/aggregate";
import { count, percent, PLATFORMS, resultLabel, ron } from "@/lib/analytics/labels";
import { Block, DemoNote } from "../../../_components/block";
import { ResultsChart } from "../../../_components/charts";
import { ClipLink } from "../../../_components/clip-drawer";
import { ClipperLink } from "../../../_components/clipper-link";
import { LiveRefresh } from "../../../_components/live-refresh";
import { requireCampaign } from "../../../_lib/access";
import { clipperNames } from "../../../_lib/names";

export const metadata: Metadata = { title: "Scor" };

const average = (values: (number | null)[]) => {
  const known = values.filter((value) => value !== null);
  return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : null;
};

// P4.10
export default async function ScorePage({ params }: PageProps<"/companie/campanii/[id]/scor">) {
  const { id } = await params;
  const { supabase } = await requireCampaign(id);
  const campaign = await getCampaignAnalytics(supabase, id);
  if (!campaign) notFound();

  const { clips, lift, spend, verifiedViews } = campaign;
  const names = await clipperNames(clips.map(({ clipperId }) => clipperId));
  const result = resultLabel(campaign.result_label);
  const days = [...campaign.campaign_results].sort((a, b) => a.day.localeCompare(b.day));
  const start = days.find((day) => !day.is_baseline)?.day;
  const score = average(clips.map((clip) => clip.score));
  const ranked = [...clips].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));

  if (clips.length === 0 && days.length === 0) {
    return (
      <EmptyState
        icon={ChartNoAxesColumn}
        title="Niciun clip postat încă."
        description="Scorul apare după primele clipuri aprobate și postate."
      />
    );
  }
  return (
    <div className="flex flex-col gap-12">
      <LiveRefresh campaignId={id} />
      <div className="flex flex-col gap-3">
        <DemoNote />
        <section aria-label="Pe scurt" className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <StatTile label="Vizualizări" value={verifiedViews} hint="verificate" />
          <StatTile
            label={`${result[0].toUpperCase()}${result.slice(1)} în plus`}
            value={lift ? lift.value : "–"}
            hint={lift ? `estimare, ${percent(lift.percent)} peste obișnuit` : "fără rezultate încă"}
          />
          <StatTile label="Cheltuit" value={ron(spend)} hint={`din ${ron(Number(campaign.budget_ron))}`} />
          <StatTile
            label="Cost la 1.000"
            value={verifiedViews ? ron((spend / verifiedViews) * 1000, 2) : "–"}
            hint="de vizualizări"
          />
          <StatTile label="Scor mediu" value={score === null ? "–" : Math.round(score)} hint="din 100" />
        </section>
      </div>

      {lift && start && (
        <Block
          title="Ce a adus campania"
          hint="Creșterea este măsurată pe campanie. Împărțirea pe clipuri este o estimare."
        >
          <ResultsChart days={days} baseline={lift.baseline} start={start} label={result} />
        </Block>
      )}

      <Block
        title="Clipurile"
        hint="Apasă pe un clip pentru detalii."
        action={
          <Link
            href={`/companie/artisti/${campaign.artist_slug}`}
            className="flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Ce merge la {campaign.artist_name}
          </Link>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-right">Scor</TableHead>
              <TableHead>Clip</TableHead>
              <TableHead>Clipper</TableHead>
              <TableHead className="text-right">Vizualizări</TableHead>
              <TableHead className="text-right first-letter:uppercase">{result} (estimare)</TableHead>
              <TableHead className="text-right">De plată</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ranked.map((clip) => (
              <TableRow key={clip.id}>
                <TableCell className="text-right text-lg font-bold tabular-nums">
                  {clip.score === null ? "–" : count(clip.score)}
                </TableCell>
                <TableCell className="min-w-60">
                  <ClipLink id={clip.id} title={clip.title} />
                  <span className="text-muted">{PLATFORMS[clip.platform]}</span>
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <ClipperLink id={clip.clipperId} name={names.get(clip.clipperId) ?? "Clipper"} />
                </TableCell>
                <TableCell className="text-right tabular-nums">{count(clip.views)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {clip.estimated !== null && !clip.suspicious ? count(clip.estimated) : "–"}
                </TableCell>
                <TableCell className="text-right whitespace-nowrap tabular-nums">
                  {clip.suspicious ? (
                    <Badge variant="danger">Plata blocată, verificare</Badge>
                  ) : (
                    ron(clip.earned)
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Block>

      <Block title="Clipperii campaniei" hint="După scorul superfan: media scorurilor la clipurile lor.">
        <Clippers clips={clips} names={names} />
      </Block>
    </div>
  );
}

function Clippers({ clips, names }: { clips: ClipStats[]; names: Map<string, string> }) {
  const rows = [...new Set(clips.map(({ clipperId }) => clipperId))]
    .map((id) => {
      const own = clips.filter((clip) => clip.clipperId === id);
      const reviewed = own.filter((clip) => clip.firstPass !== null);
      return {
        id,
        clips: own.length,
        score: average(own.map((clip) => clip.score)),
        views: own.reduce((sum, clip) => sum + (clip.suspicious ? 0 : clip.views), 0),
        firstPass: reviewed.length
          ? reviewed.filter((clip) => clip.firstPass).length / reviewed.length
          : null,
        earned: own.reduce((sum, clip) => sum + clip.earned, 0),
      };
    })
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="text-right">Scor</TableHead>
          <TableHead>Clipper</TableHead>
          <TableHead className="text-right">Clipuri</TableHead>
          <TableHead className="text-right">Vizualizări verificate</TableHead>
          <TableHead className="text-right">Aprobate din prima</TableHead>
          <TableHead className="text-right">De plată</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="tabular-nums">
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell className="text-right text-lg font-bold">
              {row.score === null ? "–" : count(row.score)}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <ClipperLink id={row.id} name={names.get(row.id) ?? "Clipper"} />
            </TableCell>
            <TableCell className="text-right">{row.clips}</TableCell>
            <TableCell className="text-right">{count(row.views)}</TableCell>
            <TableCell className="text-right">
              {row.firstPass === null ? "–" : percent(row.firstPass)}
            </TableCell>
            <TableCell className="text-right whitespace-nowrap">{ron(row.earned)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

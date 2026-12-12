import { ArrowRight, ChartNoAxesColumn } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getArtists, type ArtistAnalytics } from "@/lib/analytics/aggregate";
import { parseInsights } from "@/lib/analytics/insights";
import { count, percent, resultLabel, ron, signed } from "@/lib/analytics/labels";
import { cn } from "@/lib/utils";
import { DemoNote } from "../_components/block";
import { companyScope, requireStaff } from "../_lib/access";

export const metadata: Metadata = { title: "Analytics" };

/** On a phone the table scrolls sideways. The names of the rows stay. */
const STICKY = "sticky left-0 z-10 bg-bg transition-colors group-hover:bg-surface";

const ROWS: {
  label: string;
  value: (artist: ArtistAnalytics) => number | null;
  format: (value: number, artist: ArtistAnalytics) => string;
  lowIsGood?: boolean;
}[] = [
  { label: "Vizualizări verificate", value: (a) => a.views, format: (v) => count(v) },
  { label: "Cât se vede din clip", value: (a) => a.rates.completion, format: (v) => percent(v) },
  { label: "Pleacă în 3 secunde", value: (a) => a.rates.skip, format: (v) => percent(v), lowIsGood: true },
  { label: "Distribuiri", value: (a) => a.rates.shareRate, format: (v) => percent(v, 1) },
  { label: "Urmăritori noi la 1.000 de vizualizări", value: (a) => a.rates.followsPer1000, format: (v) => count(v, 1) },
  { label: "Trimise unui prieten", value: (a) => a.rates.sendRate, format: (v) => percent(v, 1) },
  {
    label: "Creștere față de o zi obișnuită",
    value: (a) => a.lift?.percent ?? null,
    format: (v, a) => `${signed(v)} ${resultLabel(a.resultLabel)}`,
  },
  { label: "Cost pe rezultat", value: (a) => a.costPerResult, format: (v) => ron(v, 2), lowIsGood: true },
];

export default async function ComparePage() {
  const { supabase, profile } = await requireStaff();
  const [artists, insights] = await Promise.all([
    getArtists(supabase, companyScope(profile)),
    supabase.from("artist_insights").select("artist_slug, summary"),
  ]);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8">
      <PageHeader
        title="Fiecare artist, altă rețetă"
        description="Aceleași clipuri nu merg la toți. Vezi ce merge la fiecare."
        actions={<DemoNote />}
      />
      {artists.length === 0 ? (
        <EmptyState
          icon={ChartNoAxesColumn}
          title="Încă nu ai ce compara."
          description="Cifrele apar după primele clipuri postate."
        />
      ) : (
        <>
          <Table className="text-base">
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 z-10 bg-surface">
                  <span className="sr-only">Măsură</span>
                </TableHead>
                {artists.map((artist) => (
                  <TableHead key={artist.slug} className="text-right">
                    <Link
                      href={`/companie/artisti/${artist.slug}`}
                      className="inline-flex min-h-11 items-center text-lg font-bold text-text underline-offset-4 hover:underline"
                    >
                      {artist.name}
                    </Link>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {ROWS.map(({ label, value, format, lowIsGood }) => {
                const known = artists.map(value).filter((one) => one !== null);
                // Two artists with the same number on the screen share the first place.
                const sameOnScreen = (a: number, b: number) => format(a, artists[0]) === format(b, artists[0]);
                const best = lowIsGood ? Math.min(...known) : Math.max(...known);
                return (
                  <TableRow key={label} className="group">
                    <TableCell className={cn(STICKY, "text-muted")}>{label}</TableCell>
                    {artists.map((artist) => {
                      const own = value(artist);
                      return (
                        <TableCell
                          key={artist.slug}
                          className={cn(
                            "text-right font-medium whitespace-nowrap tabular-nums",
                            known.length > 1 && own !== null && sameOnScreen(own, best) && "font-bold text-primary",
                          )}
                        >
                          {own === null ? "–" : format(own, artist)}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })}
              <TableRow className="group">
                <TableCell className={cn(STICKY, "align-top text-muted")}>Orașele cu cei mai mulți fani</TableCell>
                {artists.map((artist) => (
                  <TableCell key={artist.slug} className="text-right align-top font-medium">
                    {artist.cities.length === 0
                      ? "–"
                      : artist.cities.slice(0, 3).map(({ city, share }) => (
                          <span key={city} className="block whitespace-nowrap tabular-nums">
                            {city} <span className="text-muted">{percent(share)}</span>
                          </span>
                        ))}
                  </TableCell>
                ))}
              </TableRow>
            </TableBody>
          </Table>
          <ul className="grid gap-5 md:grid-cols-3">
            {artists.map((artist) => {
              const line = parseInsights(
                insights.data?.find(({ artist_slug }) => artist_slug === artist.slug)?.summary,
              )?.line;
              return (
                <li key={artist.slug} className="flex">
                  <Card asChild interactive className="flex-1">
                    <Link href={`/companie/artisti/${artist.slug}`}>
                      <span className="text-sm text-muted">{artist.name}</span>
                      <span className="text-xl leading-snug font-bold text-balance">
                        {line ?? "Rețeta apare după primul brief."}
                      </span>
                      <span className="mt-auto flex items-center gap-2 text-sm font-medium text-primary">
                        Vezi de ce
                        <ArrowRight aria-hidden className="size-4" />
                      </span>
                    </Link>
                  </Card>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </main>
  );
}

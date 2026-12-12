import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/stat-tile";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  getArtistAnalytics, getTopFans, type ArtistAnalytics, type Group, type Rates, type Share,
} from "@/lib/analytics/aggregate";
import { parseInsights } from "@/lib/analytics/insights";
import {
  clipCount, count, countOf, NOT_ENOUGH, percent, PLATFORMS, resultLabel, ron, signed, TRAFFIC,
} from "@/lib/analytics/labels";
import { cn } from "@/lib/utils";
import { joinUrlFor } from "@/app/clasament/[code]/join-url";
import { siteUrl } from "@/app/site-url";
import { Block, DemoNote } from "../../_components/block";
import { LengthChart } from "../../_components/charts";
import { ClipLink } from "../../_components/clip-drawer";
import { companyScope, requireStaff } from "../../_lib/access";
import { CityList } from "./city-list";
import { FansTable } from "./fans-table";
import { RegenerateButton } from "./regenerate-button";

export const metadata: Metadata = { title: "Artist" };

/**
 * Where the invite links point. The same rule as the "Pagini publice" card of a campaign: the
 * public app address when a phone can open it, otherwise the address this page was opened at.
 */
async function inviteOrigin() {
  const publicUrl = joinUrlFor("", process.env.NEXT_PUBLIC_APP_URL);
  if (publicUrl) return new URL(publicUrl).origin;
  const request = await headers();
  const first = (name: string) => request.get(name)?.split(",")[0].trim();
  const host = first("x-forwarded-host") ?? first("host");
  const opened = host && (first("x-forwarded-proto") ?? "http") + "://" + host;
  return opened && /^https?:\/\//.test(opened) && URL.canParse(opened) ? new URL(opened).origin : siteUrl;
}

// The ten blocks of shared PRD section 22.4 B, in that order, with the two of section 24.
export default async function ArtistPage({ params }: PageProps<"/companie/artisti/[slug]">) {
  const { slug } = await params;
  const { supabase, profile } = await requireStaff();
  const company = companyScope(profile);
  const [origin, artist, fans, invites, insight, jobs] = await Promise.all([
    inviteOrigin(),
    getArtistAnalytics(supabase, slug, company),
    getTopFans(supabase, slug, company),
    supabase.from("fan_invites").select("platform, handle, campaign_id").eq("artist_slug", slug),
    supabase.from("artist_insights").select("summary").eq("artist_slug", slug).maybeSingle(),
    supabase
      .from("jobs")
      .select("status, error")
      .eq("type", "analyze_comments")
      .contains("payload", { artist_slug: slug })
      .order("created_at", { ascending: false })
      .limit(1),
  ]);
  if (!artist) notFound();

  const insights = parseInsights(insight.data?.summary);
  const job = jobs.data?.[0];
  const writing = job?.status === "queued" || job?.status === "running";
  const result = resultLabel(artist.resultLabel);
  const { rates, lift } = artist;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-14 px-4 py-8">
      <PageHeader
        title={artist.name}
        description={insights?.line ?? artist.campaigns.map(({ title }) => title).join(", ")}
        actions={<DemoNote />}
      />

      <section aria-label="Pe scurt" className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <StatTile label="Clipuri" value={artist.clips} hint={artist.suspicious ? `fără ${clipCount(artist.suspicious)} ${artist.suspicious === 1 ? "suspect" : "suspecte"}` : undefined} />
        <StatTile label="Vizualizări" value={artist.views} hint="verificate" className="[&_.text-3xl]:text-2xl" />
        <StatTile label="Se vede din clip" value={rates.completion === null ? "–" : percent(rates.completion)} hint="în medie" />
        <StatTile label="Distribuiri" value={rates.shareRate === null ? "–" : percent(rates.shareRate, 1)} hint="din vizualizări" />
        <StatTile label="Creștere" value={lift ? signed(lift.percent) : "–"} hint={lift ? `${countOf(lift.value, result)} în plus` : "fără rezultate încă"} />
        <StatTile label="Cost pe rezultat" value={artist.costPerResult === null ? "–" : ron(artist.costPerResult, 2)} hint="estimare" className="[&_.text-3xl]:text-2xl" />
      </section>

      <Block title="Ce funcționează" hint="Tipurile de momente. Cea mai bună valoare din fiecare coloană e evidențiată.">
        <MomentGrid groups={artist.moments} result={result} />
      </Block>

      <div className="grid gap-14 lg:grid-cols-2 lg:gap-8">
        <Block title="Ce deschidere oprește scroll-ul" hint="Câți oameni pleacă în primele 3 secunde. Mai puțin e mai bine.">
          <ul className="flex flex-col gap-4">
            {artist.hooks.map((group, index) => (
              <Meter
                key={group.key}
                label={group.label}
                note={clipCount(group.clips)}
                share={group.rates?.skip ?? null}
                best={index === 0 && group.rates?.skip != null}
              />
            ))}
          </ul>
        </Block>
        <Block title="Cât de lung" hint="Pe lungimea clipului, în secunde.">
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="text-sm text-muted">Cât se vede din clip</h3>
              <LengthChart bars={bars(artist.lengths, "completion")} />
            </div>
            <div>
              <h3 className="text-sm text-muted">Distribuiri</h3>
              <LengthChart bars={bars(artist.lengths, "shareRate")} decimals={1} />
            </div>
          </div>
        </Block>
      </div>

      <Block title="Unde și când" hint="Câți oameni reacționează, pe platformă și oră. Verde mai aprins înseamnă mai bine.">
        <Schedule artist={artist} />
      </Block>

      <Block title="Cine se uită">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Audience title="Vârstă" shares={artist.audience.age} />
          <Audience title="Gen" shares={artist.audience.gender} names={{ f: "Femei", m: "Bărbați" }} />
          <Audience title="Orașe" shares={artist.audience.cities} />
          <Audience title="De unde vin" shares={artist.audience.traffic} names={TRAFFIC} />
        </div>
      </Block>

      <Block
        title="Harta publicului"
        hint="Unde îi găsești: pentru concerte, bilete și reclame. Estimare din statisticile de audiență ale clipurilor."
      >
        {artist.cities.length ? (
          <CityList artist={artist.name} cities={artist.cities} />
        ) : (
          <p className="text-muted">{NOT_ENOUGH}</p>
        )}
      </Block>

      <Block title="De la vizualizare la rezultat" hint={`Câți fac următorul pas. Pentru ${result} este o estimare.`}>
        <Funnel funnel={artist.funnel} result={result} />
      </Block>

      <Block title="Cele mai bune și cele mai slabe" hint="După scorul superfan. Apasă pe un clip pentru detalii.">
        <div className="grid gap-5 lg:grid-cols-2">
          <Ranking title="Fă mai multe ca acestea" clips={artist.top} good />
          <Ranking title="Evită ce au acestea" clips={artist.bottom} />
        </div>
      </Block>

      <Block title="Ce spun oamenii">
        {insights?.themes.length ? (
          <ul className="grid gap-5 md:grid-cols-3">
            {insights.themes.map((theme) => (
              <li key={theme.title} className="flex">
                <Card className="flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-lg font-semibold">{theme.title}</h3>
                    <Badge variant="accent">
                      {theme.count === 1 ? "1 comentariu" : countOf(theme.count, "comentarii")}
                    </Badge>
                  </div>
                  <p className="text-muted">„{theme.example}”</p>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">
            {insights
              ? "Prea puține comentarii ca să găsim teme. E nevoie de cel puțin 10."
              : "Temele apar odată cu brief-ul."}
          </p>
        )}
      </Block>

      <Block
        title="Top fani din comentarii"
        hint="Fanii care comentează cel mai des sunt cei mai buni candidați de clipperi."
      >
        {fans.length ? (
          <FansTable
            slug={slug}
            fans={fans}
            invited={Object.fromEntries(
              (invites.data ?? []).map(({ platform, handle, campaign_id }) => {
                // The join page opens only for live and ended campaigns.
                const campaign = artist.campaigns.find(
                  ({ id, status }) => id === campaign_id && (status === "live" || status === "ended"),
                );
                return [
                  `${platform} ${handle}`,
                  campaign ? { code: campaign.code, title: campaign.title } : null,
                ];
              }),
            )}
            origin={origin}
            campaigns={artist.campaigns.filter(({ status }) => status === "live")}
          />
        ) : (
          <p className="text-muted">{NOT_ENOUGH}. Apar aici cei cu cel puțin 3 comentarii.</p>
        )}
      </Block>

      <Block
        title="Brief pentru următoarea campanie"
        hint="Scris de AI doar din cifrele de mai sus."
        action={<RegenerateButton slug={slug} writing={writing} />}
      >
        {job?.status === "failed" && <p className="text-danger">{job.error}</p>}
        {insights ? (
          <ol className="flex flex-col divide-y divide-border rounded-card border border-border bg-surface">
            {insights.bullets.map(({ title, text }, index) => (
              <li key={title} className="grid grid-cols-[2.5rem_1fr] gap-2 p-5">
                <span aria-hidden className="text-2xl font-bold text-primary tabular-nums">
                  {index + 1}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-muted">Nu există încă un brief. Apasă „Regenerează” și îl scriem din cifrele acestea.</p>
        )}
      </Block>
    </main>
  );
}

const bars = (groups: Group[], key: "completion" | "shareRate") =>
  groups.map(({ label, clips, rates }) => ({ label, clips, value: rates?.[key] ?? null }));

function MomentGrid({ groups, result }: { groups: Group[]; result: string }) {
  const columns: { key: keyof Rates; label: string; format: (value: number) => string }[] = [
    { key: "completion", label: "Se vede din clip", format: (value) => percent(value) },
    { key: "shareRate", label: "Distribuiri", format: (value) => percent(value, 1) },
    { key: "followsPer1000", label: "Urmăritori noi la 1.000", format: (value) => count(value, 1) },
    { key: "estimated", label: `${result} pe clip (estimare)`, format: (value) => count(value) },
  ];
  return (
    <Table className="text-base">
      <TableHeader>
        <TableRow>
          <TableHead>Moment</TableHead>
          {columns.map(({ key, label }) => (
            <TableHead key={key} className="text-right first-letter:uppercase">{label}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map(({ key, label, clips, rates }) => (
          <TableRow key={key}>
            <TableCell className="font-medium">
              {label} <span className="text-sm font-normal text-muted">{clipCount(clips)}</span>
            </TableCell>
            {rates ? (
              columns.map((column) => {
                const value = rates[column.key];
                const best = Math.max(...groups.map((group) => group.rates?.[column.key] ?? 0));
                return (
                  <TableCell key={column.key} className="text-right tabular-nums">
                    <span
                      className={cn(
                        "inline-block rounded-pill px-3 py-1",
                        value !== null && value === best && value > 0 && "bg-primary font-bold text-on-primary",
                      )}
                    >
                      {value === null ? "–" : column.format(value)}
                    </span>
                  </TableCell>
                );
              })
            ) : (
              <TableCell colSpan={columns.length} className="text-right text-muted">{NOT_ENOUGH}</TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

type MeterProps = { label: string; note?: string; share: number | null; best?: boolean };

function Meter({ label, note, share, best }: MeterProps) {
  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span>
          {label} {note && <span className="text-sm text-muted">{note}</span>}
        </span>
        <span className={cn("tabular-nums", share === null ? "text-sm text-muted" : "font-medium", best && "text-primary")}>
          {share === null ? NOT_ENOUGH : percent(share)}
        </span>
      </div>
      <div aria-hidden className="h-2 overflow-hidden rounded-pill bg-bg">
        <div
          className={cn("h-full rounded-pill", best ? "bg-primary" : "bg-deep")}
          style={{ width: `${Math.min(100, (share ?? 0) * 100)}%` }}
        />
      </div>
    </li>
  );
}

/** Platform by hour block. The totals stay useful when single cells have too few clips. */
function Schedule({ artist }: { artist: ArtistAnalytics }) {
  const rows = [
    ...artist.platforms.map((platform, index) => ({
      label: platform.label,
      cells: [...artist.schedule[index], platform],
    })),
    { label: "Toate platformele", cells: [...artist.hours, null] },
  ];
  const known = rows.flatMap(({ cells }) => cells.flatMap((cell) => cell?.rates?.engagement ?? []));
  const low = Math.min(...known);
  const high = Math.max(...known);
  return (
    <Table className="text-base">
      <TableHeader>
        <TableRow>
          <TableHead>Platformă</TableHead>
          {artist.hours.map(({ key }) => (
            <TableHead key={key} className="text-center">{key}</TableHead>
          ))}
          <TableHead className="text-center">Toată ziua</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(({ label, cells }) => (
          <TableRow key={label}>
            <TableCell className="font-medium whitespace-nowrap">{label}</TableCell>
            {cells.map((cell, index) => {
              const value = cell?.rates?.engagement;
              if (value === undefined || value === null) {
                return (
                  <TableCell key={index} className="text-center text-sm text-muted">
                    {cell && NOT_ENOUGH}
                  </TableCell>
                );
              }
              const strength = high > low ? (value - low) / (high - low) : 0;
              return (
                <TableCell
                  key={index}
                  className={cn("text-center tabular-nums", strength === 1 && "font-bold")}
                  style={{
                    background: `color-mix(in srgb, var(--color-primary) ${Math.round(4 + strength * 32)}%, transparent)`,
                  }}
                >
                  {percent(value, 1)}
                </TableCell>
              );
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

type AudienceProps = { title: string; shares: Share[]; names?: Record<string, string> };

function Audience({ title, shares, names }: AudienceProps) {
  const best = Math.max(...shares.map(({ share }) => share));
  return (
    <Card>
      <h3 className="font-semibold">{title}</h3>
      {shares.length === 0 ? (
        <p className="text-muted">{NOT_ENOUGH}</p>
      ) : (
        <ul className="flex flex-col gap-3 text-sm">
          {shares.map(({ key, share }) => (
            <Meter key={key} label={names?.[key] ?? key} share={share} best={share === best} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function Funnel({ funnel, result }: { funnel: ArtistAnalytics["funnel"]; result: string }) {
  const steps = [
    { label: "Vizualizări", value: funnel.views },
    { label: "Interacțiuni", value: funnel.interactions },
    { label: "Click pe sunet", value: funnel.soundClicks },
    { label: "Urmăritori noi", value: funnel.follows },
    { label: `${result} în plus (estimare)`, value: funnel.results, views: funnel.resultViews },
  ];
  return (
    <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {steps.map(({ label, value, views = funnel.views }, index) => (
        <li key={label} className="flex flex-col gap-1 rounded-card border border-border bg-surface p-5">
          <span className="text-sm text-muted first-letter:uppercase">{label}</span>
          <span className="text-2xl font-bold tabular-nums">{value === null ? "–" : count(value)}</span>
          {index > 0 && value !== null && views > 0 && (
            <span className="text-sm text-muted">
              {count((value / views) * 1000)} la 1.000 de vizualizări
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

type RankingProps = { title: string; clips: ArtistAnalytics["top"]; good?: boolean };

function Ranking({ title, clips, good }: RankingProps) {
  return (
    <Card>
      <h3 className="text-lg font-semibold">{title}</h3>
      {clips.length === 0 ? (
        <p className="text-muted">{NOT_ENOUGH}</p>
      ) : (
        <ol className="flex flex-col divide-y divide-border">
          {clips.map((clip) => (
            <li key={clip.id} className="grid grid-cols-[3rem_1fr] items-center gap-3 py-3">
              <span className={cn("text-2xl font-bold tabular-nums", good ? "text-primary" : "text-muted")}>
                {count(clip.score)}
              </span>
              <div className="min-w-0">
                <ClipLink id={clip.id} title={clip.title} />
                <p className="text-sm text-muted">
                  {PLATFORMS[clip.platform]}. {clip.reason}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

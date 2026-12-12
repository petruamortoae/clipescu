"use client";

import { ArrowDown, ArrowUp, ChevronDown, Search, SearchX } from "lucide-react";
import { Popover } from "radix-ui";
import { useId, useState, type ReactNode } from "react";
import { AchievementIcon } from "@/components/ui/achievement-icon";
import { AchievementRow } from "@/components/ui/achievement-row";
import { Button } from "@/components/ui/button";
import { ClipperCard } from "@/components/ui/clipper-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CATALOGUE, TIERS, TROPHY_CODES, type TrophyCode } from "@/lib/achievements/catalogue";
import type { Clipper, ClippersOverview } from "@/lib/analytics/clippers";
import { count, countOf, percent, ron } from "@/lib/analytics/labels";
import { levelName, levels } from "@/lib/points/rules";
import { cn } from "@/lib/utils";
import { ClipperLink } from "./clipper-link";
import { ClippersMatrix } from "./clippers-matrix";

const day = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short", timeZone: "Europe/Bucharest" });
const LEVELS: string[] = levels.map(({ name }) => name);

type Column = { label: string; value: (one: Clipper) => number | string; cell: (one: Clipper) => ReactNode; left?: boolean };
const COLUMNS = {
  name: { label: "Nume", left: true, value: (one) => one.name, cell: (one) => <ClipperLink id={one.id} name={one.name} /> },
  level: { label: "Nivel", left: true, value: (one) => LEVELS.indexOf(one.level), cell: (one) => levelName(one.level) },
  points: { label: "Puncte", value: (one) => one.points, cell: (one) => count(one.points) },
  score: { label: "Scor superfan", value: (one) => one.score ?? -1, cell: (one) => (one.score === null ? "–" : count(one.score, 1)) },
  views: { label: "Vizualizări verificate", value: (one) => one.views, cell: (one) => count(one.views) },
  clips: { label: "Clipuri aprobate", value: (one) => one.clips, cell: (one) => count(one.clips) },
  firstPass: { label: "Aprobate din prima", value: (one) => one.firstPass ?? -1,
    cell: (one) => (one.firstPass === null ? "–" : percent(one.firstPass)) },
  earnings: { label: "Câștiguri", value: (one) => one.earnings, cell: (one) => ron(one.earnings) },
  streak: { label: "Zile la rând", value: (one) => one.streak, cell: (one) => count(one.streak) },
  trophies: { label: "Achievements", left: true, value: (one) => one.trophies.length,
    cell: (one) => (
      <span className="flex items-center gap-3">
        <span className="w-5 text-right">{one.trophies.length}</span>
        <AchievementRow achievements={one.trophies} max={3} />
      </span>
    ) },
  campaigns: { label: "Campanii", value: (one) => one.campaigns.length, cell: (one) => count(one.campaigns.length) },
  lastActive: { label: "Ultima activitate", value: (one) => Date.parse(one.lastActive ?? "") || 0,
    cell: (one) => (one.lastActive ? day.format(new Date(one.lastActive)) : "–") },
} satisfies Record<string, Column>;
type Key = keyof typeof COLUMNS;
const KEYS = Object.keys(COLUMNS) as Key[];

const NO_FILTERS = { search: "", campaign: "", artist: "", level: "", codes: [] as TrophyCode[], tier: 0, active: false };
const field = "h-11 min-w-0 rounded-xl border border-border bg-bg px-3 text-sm";
const plain = (text: string) => text.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Section 25.2: cards, table and matrix over the same filtered list. */
export function ClippersView({ clippers, campaigns }: ClippersOverview) {
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState<{ key: Key; down: boolean }>({ key: "points", down: true });
  const sortId = useId();
  const set = (change: Partial<typeof NO_FILTERS>) => setFilters((now) => ({ ...now, ...change }));
  const { search, campaign, artist, level, codes, tier, active } = filters;

  const list = clippers.filter((one) =>
    plain(one.name).includes(plain(search)) &&
    (!campaign || one.campaigns.some(({ id }) => id === campaign)) &&
    (!artist || one.campaigns.some((joined) => joined.artist === artist)) &&
    (!level || one.level === level) && (!active || one.activeThisWeek) &&
    codes.every((code) => one.trophies.some((held) => held.code === code && held.tier >= tier)) &&
    (codes.length > 0 || tier === 0 || one.trophies.some((held) => held.tier >= tier)),
  ).sort((a, b) => {
    const { value }: Column = COLUMNS[sort.key];
    const [x, y] = [value(a), value(b)];
    const order = typeof x === "string" ? x.localeCompare(String(y), "ro") : x - Number(y);
    return (sort.down ? -order : order) || a.name.localeCompare(b.name, "ro");
  });
  const sortBy = (key: Key) => setSort((now) => ({ key, down: now.key === key ? !now.down : key !== "name" }));

  return (
    <div className="flex flex-col gap-5">
      <div role="search" aria-label="Filtre" className="flex flex-wrap items-center gap-3">
        <span className="relative min-w-52 flex-1">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
          <Input type="search" value={search} onChange={(event) => set({ search: event.target.value })}
            placeholder="Caută după nume" aria-label="Caută după nume" className="pl-10" />
        </span>
        <Pick label="Campanie" all="Toate campaniile" value={campaign} onChange={(value) => set({ campaign: value })}
          options={campaigns.map(({ id, title }) => [id, title])} />
        <Pick label="Artist" all="Toți artiștii" value={artist} onChange={(value) => set({ artist: value })}
          options={[...new Set(campaigns.map((one) => one.artist))].map((name) => [name, name])} />
        <Pick label="Nivel" all="Toate nivelurile" value={level} onChange={(value) => set({ level: value })}
          options={LEVELS.map((name) => [name, levelName(name)])} />
        <Trophies codes={codes} onChange={(value) => set({ codes: value })} />
        <Pick label="Treaptă minimă" all="Orice treaptă" value={tier ? String(tier) : ""}
          onChange={(value) => set({ tier: Number(value) })}
          options={TIERS.slice(1).map(({ name }, i) => [String(i + 1), i === 4 ? name : `Cel puțin ${name}`])} />
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={active} onChange={(event) => set({ active: event.target.checked })}
            className="size-5 accent-primary" />
          Activi săptămâna asta
        </label>
      </div>

      <Tabs defaultValue="carduri">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <TabsList>
            <TabsTrigger value="carduri">Carduri</TabsTrigger>
            <TabsTrigger value="tabel">Tabel</TabsTrigger>
            <TabsTrigger value="matrice">Matrice</TabsTrigger>
          </TabsList>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span role="status" className="text-muted">{list.length === 1 ? "1 clipper" : countOf(list.length, "clipperi")}</span>
            {filters !== NO_FILTERS && (
              <Button variant="ghost" size="sm" onClick={() => setFilters(NO_FILTERS)}>Șterge filtrele</Button>
            )}
            <label htmlFor={sortId} className="text-muted">Sortează după</label>
            <select id={sortId} value={sort.key} className={field}
              onChange={(event) => { const key = event.target.value as Key; setSort({ key, down: key !== "name" }); }}>
              {KEYS.map((key) => <option key={key} value={key}>{COLUMNS[key].label}</option>)}
            </select>
          </div>
        </div>
        {!list.length ? <EmptyState icon={SearchX} title="Niciun clipper nu se potrivește filtrelor." /> : (
          <>
            <TabsContent value="carduri">
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((one) => <li key={one.id} className="min-w-0"><ClipperCard clipper={one} /></li>)}
              </ul>
            </TabsContent>
            <TabsContent value="tabel"><ClippersTable clippers={list} sort={sort} onSort={sortBy} /></TabsContent>
            <TabsContent value="matrice"><ClippersMatrix clippers={list} /></TabsContent>
          </>
        )}
      </Tabs>
    </div>
  );
}

type ClippersTableProps = { clippers: Clipper[]; sort: { key: Key; down: boolean }; onSort: (key: Key) => void };
function ClippersTable({ clippers, sort, onSort }: ClippersTableProps) {
  const Arrow = sort.down ? ArrowDown : ArrowUp;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {KEYS.map((key) => {
            const { label, left }: Column = COLUMNS[key];
            const sorted = sort.key === key;
            return (
              <TableHead key={key} aria-sort={sorted ? (sort.down ? "descending" : "ascending") : undefined}
                className={cn("px-0", !left && "text-right", key === "name" && "sticky left-0 z-10 bg-surface")}>
                <button type="button" onClick={() => onSort(key)}
                  className={cn("inline-flex min-h-11 items-center gap-1 px-4 hover:text-text", sorted && "text-text")}>
                  {label}{sorted && <Arrow aria-hidden className="size-3.5" />}
                </button>
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody className="tabular-nums">
        {clippers.map((one) => (
          <TableRow key={one.id}>
            {KEYS.map((key) => {
              const { cell, left }: Column = COLUMNS[key];
              return (
                <TableCell key={key}
                  className={cn("py-1.5 whitespace-nowrap", !left && "text-right", key === "name" && "sticky left-0 z-10 bg-bg")}>
                  {cell(one)}
                </TableCell>
              );
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

type PickProps = { label: string; all: string; value: string; onChange: (value: string) => void; options: string[][] };
function Pick({ label, all, value, onChange, options }: PickProps) {
  return (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className={cn(field, "max-w-52")}>
      <option value="">{all}</option>
      {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select>
  );
}

function Trophies({ codes, onChange }: { codes: TrophyCode[]; onChange: (codes: TrophyCode[]) => void }) {
  return (
    <Popover.Root>
      <Popover.Trigger className={cn(field, "inline-flex items-center gap-2")}>
        {!codes.length ? "Are trofeul" : codes.length === 1 ? `Are ${CATALOGUE[codes[0]].title}` : `Are ${codes.length} trofee`}
        <ChevronDown aria-hidden className="size-4 text-muted" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={8} collisionPadding={16} aria-label="Are toate trofeele bifate"
          className="z-40 grid max-h-[min(26rem,var(--radix-popover-content-available-height))] w-72 overflow-y-auto rounded-card border border-border bg-surface p-2 shadow-xl">
          {TROPHY_CODES.map((code) => (
            <label key={code} className="flex min-h-11 items-center gap-3 rounded-xl px-2 text-sm hover:bg-bg">
              <input type="checkbox" checked={codes.includes(code)} className="size-5 accent-primary"
                onChange={(event) => onChange(event.target.checked ? [...codes, code] : codes.filter((one) => one !== code))} />
              <AchievementIcon code={code} tier={2} plain className="size-8" />
              {CATALOGUE[code].title}
            </label>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

import { AchievementIcon } from "@/components/ui/achievement-icon";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CATALOGUE, TIERS, TROPHY_CODES } from "@/lib/achievements/catalogue";
import type { Clipper } from "@/lib/analytics/clippers";
import { cn } from "@/lib/utils";
import { ClipperLink } from "./clipper-link";

/** Epic and Exclusiv start with the same letter, so the last one is an X. */
const INITIALS = ["C", "N", "R", "E", "L", "X"];

function Tier({ tier, className }: { tier: number; className?: string }) {
  return (
    <span aria-hidden style={tier === 5 ? undefined : { backgroundColor: TIERS[tier].color }}
      className={cn("grid size-8 place-items-center rounded-lg text-sm font-bold text-bg", tier === 5 && "tier-exclusiv", className)}>
      {INITIALS[tier]}
    </span>
  );
}

/** Section 26.5: one row per clipper, one column per trophy. The colour and the letter are the tier. */
export function ClippersMatrix({ clippers }: { clippers: Clipper[] }) {
  const tierOf = (one: Clipper, code: string) => one.trophies.find((held) => held.code === code)?.tier ?? -1;
  return (
    <div className="flex flex-col gap-4">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="sticky left-0 z-10 bg-surface">Clipper</TableHead>
            {TROPHY_CODES.map((code) => (
              <TableHead key={code} title={CATALOGUE[code].title} className="relative px-1.5 py-2 text-center">
                <span className="sr-only">{CATALOGUE[code].title}, deținut de </span>
                <AchievementIcon code={code} tier={2} plain className="mx-auto flex size-9" />
                <span className="text-xs tabular-nums">{clippers.filter((one) => tierOf(one, code) >= 0).length}</span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {clippers.map((one) => (
            <TableRow key={one.id}>
              <TableCell className="sticky left-0 z-10 bg-bg py-1 whitespace-nowrap"><ClipperLink id={one.id} name={one.name} /></TableCell>
              {TROPHY_CODES.map((code) => {
                const tier = tierOf(one, code);
                const name = tier >= 0 ? TIERS[tier].name : "Nu are";
                return (
                  <TableCell key={code} title={`${CATALOGUE[code].title} · ${name}`} className="relative px-1.5 py-1">
                    {tier >= 0 ? <Tier tier={tier} className="mx-auto" />
                      : <span aria-hidden className="mx-auto block size-8 rounded-lg border border-border" />}
                    <span className="sr-only">{name}</span>
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <ul aria-label="Trepte" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
        {TIERS.map(({ name }, tier) => (
          <li key={name} className="flex items-center gap-2"><Tier tier={tier} className="size-6 text-xs" />{name}</li>
        ))}
      </ul>
    </div>
  );
}

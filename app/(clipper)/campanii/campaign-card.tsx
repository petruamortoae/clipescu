"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Clock3, Gift, LockKeyhole, UsersRound, Zap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { Campaign } from "./data";

const numbers = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 2 });

export function quantity(value: number, singular: string, plural: string) {
  const de = value && (value % 100 >= 20 || value % 100 === 0) ? " de " : " ";
  return numbers.format(value) + de + (value === 1 ? singular : plural);
}

// The base seed has no artwork. Give each title a distinct cover until one is uploaded.
const coverColors: Record<string, string> = {
  NOVA1: "from-accent via-accent/50",
  RADU1: "from-primary via-primary/30",
  ILIN1: "from-danger via-danger/30",
  FEST1: "from-ok via-ok/30",
};

function Cover({ campaign }: { campaign: Campaign }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative isolate flex min-h-48 items-end overflow-hidden rounded-t-card bg-bg p-5">
      <div aria-hidden className={`absolute inset-0 -z-20 bg-linear-to-br ${coverColors[campaign.code] ?? "from-accent via-accent/40"} to-bg`}>
        <div className="absolute -inset-16 -rotate-12 bg-[repeating-linear-gradient(120deg,transparent_0_26px,var(--color-bg)_26px_29px)] opacity-25" />
        <span className="absolute top-7 -right-2 -skew-x-12 text-8xl leading-none font-extrabold tracking-tighter text-text/20">
          {campaign.code}
        </span>
      </div>
      {campaign.cover_url && !failed && (
        <Image src={campaign.cover_url} alt="" fill unoptimized className="-z-10 object-cover"
          onError={() => setFailed(true)} />
      )}
      <div className="absolute inset-0 -z-10 bg-linear-to-t from-bg via-bg/40 to-transparent" />
      <div className="absolute inset-x-4 top-4 flex flex-wrap justify-between gap-2 text-xs font-medium">
        <Badge className="max-w-full bg-bg/90 px-3 py-1.5">
            <span className="truncate">{campaign.company}</span>
          </Badge>
        {campaign.requires_approval && (
          <Badge variant="warn" className="bg-bg/90 px-3 py-1.5">
            <LockKeyhole size={13} aria-hidden /> Cu aprobare
          </Badge>
        )}
        {campaign.allows_original && (
          <Badge className="bg-bg/90 px-3 py-1.5">Și conținut original</Badge>
        )}
      </div>
      <div className="mt-12 min-w-0 wrap-anywhere">
        <p className="text-sm font-medium">{campaign.artist_name}</p>
        <p className="text-2xl font-bold leading-tight tracking-tight">{campaign.track_title || campaign.title}</p>
      </div>
    </div>
  );
}

function cardAction(campaign: Campaign, status: string | undefined, canParticipate: boolean) {
  if (!canParticipate) return "Vezi campania";
  if (status === "accepted") return "Vezi clipurile";
  if (status === "requested") return "Cererea ta așteaptă răspuns";
  if (status === "rejected") return "Cerere respinsă";
  return campaign.requires_approval ? "Aplică la campanie" : "Vezi campania";
}

export function CampaignCard({
  campaign, header = false, status, canParticipate = true,
}: {
  campaign: Campaign;
  header?: boolean;
  status?: string;
  canParticipate?: boolean;
}) {
  const { remaining, budget_ron: budget, daysLeft } = campaign;
  const percent = budget > 0 ? Math.min(100, (remaining / budget) * 100) : 0;
  const content = (
    <>
      <Cover campaign={campaign} />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm">
              <strong className="text-xl text-primary">{quantity(campaign.rate_per_1k_ron, "leu", "lei")}</strong>{" "}
              la 1.000 de vizualizări
            </p>
            {!header && <ArrowUpRight size={20} className="shrink-0 text-primary" aria-hidden />}
          </div>
          <p className="mt-1 flex items-center gap-1 text-sm font-medium">
            <Zap size={16} className="text-primary" aria-hidden />
            {quantity(campaign.campaign_points, "punct", "puncte")} pe clip valid
          </p>
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap justify-between gap-1 text-sm">
            <span className="text-muted">Buget rămas</span>
            <span className="tabular-nums">{numbers.format(remaining)} din {quantity(budget, "leu", "lei")}</span>
          </div>
          <Progress value={percent} aria-label="Buget rămas" className="h-2" />
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <UsersRound size={16} aria-hidden /> {quantity(campaign.memberCount, "clipper", "clipperi")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock3 size={16} aria-hidden />
            {campaign.status === "ended" ? "Încheiată" : daysLeft === null ? "Fără termen" : daysLeft === 0 ? "Termen încheiat" :
              daysLeft === 1 ? "O zi rămasă" : quantity(daysLeft, "zi", "zile") + " rămase"}
          </span>
        </div>
        <p className="flex items-center gap-2 border-t border-border pt-4 text-sm wrap-anywhere">
          <Gift size={18} className="shrink-0 text-primary" aria-hidden />
          {campaign.reward ?? "Fără recompensă suplimentară"}
        </p>
        {!header && (
          <span className={cn(
            buttonVariants({ variant: !status && canParticipate && campaign.requires_approval ? "primary" : "secondary" }),
            "mt-auto h-auto min-h-11 px-2 py-2 text-center whitespace-normal",
          )}>
            {cardAction(campaign, status, canParticipate)}
          </span>
        )}
      </div>
    </>
  );

  if (header) {
    return (
      <Card className="grid gap-0 overflow-hidden p-0 md:grid-cols-2 md:[&>div:first-child]:rounded-none">
        {content}
      </Card>
    );
  }
  return (
    <Card asChild interactive className="h-full gap-0 p-0 motion-safe:active:scale-[0.97]">
      <Link href={`/campanii/${campaign.id}`}>
        {content}
      </Link>
    </Card>
  );
}

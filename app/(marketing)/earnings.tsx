"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { computePoints } from "@/lib/points/rules";
import type { Campaign } from "../(clipper)/campanii/data";
import { quantity } from "../(clipper)/campanii/campaign-card";

type Terms = Pick<Campaign, "id" | "title" | "min_views_threshold" | "max_paid_views_per_clip" |
  "rate_per_1k_ron" | "campaign_points">;
const amount = new Intl.NumberFormat("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function Earnings({ campaigns }: { campaigns: Terms[] }) {
  const [selected, setSelected] = useState(campaigns[0]?.id);
  const [input, setInput] = useState("10000");
  const campaign = campaigns.find((c) => c.id === selected) ?? campaigns[0];
  if (!campaign) return null;

  const threshold = campaign.min_views_threshold;
  const cap = campaign.max_paid_views_per_clip;
  const rate = campaign.rate_per_1k_ron;
  const views = Number(input);
  const valid = /^\d{1,12}$/.test(input);
  const { earnings, payable } = computePoints({
    views: valid ? views : 0, status: "posted", threshold, cap, rate, campaignPoints: campaign.campaign_points,
  });
  const presets = [...new Set([Math.max(0, threshold - 1), threshold, Math.max(10000, threshold * 2), cap])]
    .sort((a, b) => a - b);

  return (
    <Card className="min-w-0 gap-5 p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl font-semibold">Cât valorează un clip?</h3>
        <Badge variant="warn">Simulat</Badge>
      </div>
      <label className="grid gap-2 text-sm text-muted">
        Campanie
        <select value={campaign.id} onChange={(event) => setSelected(event.target.value)}
          className="h-12 w-full min-w-0 rounded-xl border border-border bg-bg px-3 text-base text-text">
          {campaigns.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </label>
      <div className="space-y-2">
        <label htmlFor="verified-views" className="text-sm text-muted">Vizualizări verificate</label>
        <Input id="verified-views" inputMode="numeric" pattern="[0-9]*" maxLength={12}
          value={input} onChange={(event) => setInput(event.target.value.trim())} aria-invalid={!valid}
          aria-describedby="estimate-note" className="h-12 text-lg font-bold tabular-nums" />
        <div className="flex flex-wrap gap-2">
          {presets.map((value) => (
            <Button key={value} size="sm" variant="secondary" aria-pressed={valid && views === value}
              className="px-3 tabular-nums aria-pressed:border-primary aria-pressed:text-primary"
              onClick={() => setInput(String(value))}>
              {value.toLocaleString("ro-RO")}
            </Button>
          ))}
        </div>
      </div>
      <div className="space-y-2 border-t border-border pt-5">
        <p className="text-sm text-muted">{quantity(rate, "leu", "lei")} la 1.000 de vizualizări plătite</p>
        <output htmlFor="verified-views" className="block text-4xl font-bold tracking-tight text-primary tabular-nums wrap-anywhere sm:text-5xl">
          {valid ? amount.format(earnings) + " lei" : "—"}
        </output>
        <p id="estimate-note" className="text-sm leading-relaxed">
          {!valid ? "Scrie un număr întreg de vizualizări, fără puncte sau virgule." :
            views < threshold ? "Mai ai nevoie de " + quantity(threshold - views, "vizualizare", "vizualizări") +
              " ca să atingi pragul de plată." :
              (views > cap ? "Ai atins plafonul. " : "") +
              (payable === 1 ? "Se plătește o vizualizare" : "Se plătesc " + quantity(payable, "vizualizare", "vizualizări")) +
              " pentru acest clip."}
        </p>
        <p className="text-sm text-muted">
          Prag {threshold.toLocaleString("ro-RO")} · Plafon {cap.toLocaleString("ro-RO")} pe clip
        </p>
      </div>
    </Card>
  );
}

"use client";

import { useState, type CSSProperties } from "react";
import { computePoints } from "@/lib/points/rules";
import { cn } from "@/lib/utils";
import type { Campaign } from "../(clipper)/campanii/data";
import { pill, quantity } from "./brand";

type Terms = Pick<Campaign, "id" | "artist_name" | "min_views_threshold" | "max_paid_views_per_clip" |
  "rate_per_1k_ron" | "campaign_points">;
const number = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 2 });

// The slider is logarithmic above zero, so small clips get as much room as viral ones.
const STEPS = 1000;
const MIN = 100;
function toViews(step: number, max: number) {
  if (step <= 0) return 0;
  if (step >= STEPS) return max;
  const exact = MIN * (max / MIN) ** (step / STEPS);
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(exact)) - 1);
  return Math.round(exact / unit) * unit;
}
function toStep(views: number, max: number) {
  if (views <= 0) return 0;
  return Math.min(STEPS, Math.max(1, Math.round(Math.log(views / MIN) / Math.log(max / MIN) * STEPS)));
}

export function Earnings({ campaigns }: { campaigns: Terms[] }) {
  const [selected, setSelected] = useState(campaigns[0]?.id);
  const [step, setStep] = useState<number | null>(null);
  const [views, setViews] = useState(50000);
  const campaign = campaigns.find((c) => c.id === selected) ?? campaigns[0];
  if (!campaign) return null;

  const { min_views_threshold: threshold, max_paid_views_per_clip: cap, rate_per_1k_ron: rate } = campaign;
  const max = Math.max(cap * 2, 1000);
  const { earnings, total } = computePoints({
    views, status: "posted", threshold, cap, rate, campaignPoints: campaign.campaign_points,
  });
  // While dragging, the handle keeps the exact step: rounded views may map to a neighbour.
  const at = step ?? toStep(views, max);
  const presets = [...new Set([1000, threshold, 10000, 50000, cap])].sort((a, b) => a - b);
  const show = (value: number) => { setStep(null); setViews(value); };

  return (
    <div className="min-w-0 rounded-card bg-bg p-5 text-text shadow-[5px_5px_0_var(--color-accent)] sm:p-9 sm:shadow-[8px_8px_0_var(--color-accent)]">
      {campaigns.length > 1 && (
        <div role="group" aria-label="Campania" className="mb-6 flex flex-wrap gap-2">
          {campaigns.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === campaign.id} className={pill}
              onClick={() => { setStep(null); setSelected(c.id); }}>
              {c.artist_name}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
        <label htmlFor="vizualizari">Vizualizări verificate</label>
        <span className="text-sm text-primary">{quantity(rate, "leu", "lei")} la 1.000</span>
      </div>
      <output htmlFor="vizualizari" className="my-4 block text-[clamp(3rem,6vw,5.5rem)] leading-none font-extrabold tracking-[-0.045em] tabular-nums">
        {number.format(views)}
      </output>
      <input id="vizualizari" type="range" min={0} max={STEPS} value={at} step={10}
        onChange={(event) => {
          const next = Number(event.target.value);
          setStep(next);
          setViews(toViews(next, max));
        }}
        aria-valuetext={quantity(views, "vizualizare", "vizualizări")}
        style={{ "--progress": at / STEPS * 100 + "%" } as CSSProperties} className="views-slider" />
      <div className="mt-3 flex flex-wrap gap-2">
        {presets.map((value) => (
          <button key={value} type="button" aria-pressed={views === value} onClick={() => show(value)}
            className={cn(pill, "tabular-nums")}>
            {number.format(value)}
          </button>
        ))}
      </div>
      <dl className="mt-7 grid grid-cols-2 gap-4 border-t border-border pt-6">
        {[["Câștig estimat", number.format(earnings) + " lei", "text-primary"], ["Puncte", number.format(total), ""]].map(([label, value, color]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className={cn("mt-1 text-[clamp(1.7rem,3.4vw,3.2rem)] leading-tight font-extrabold tracking-[-0.04em] tabular-nums wrap-anywhere", color)}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 min-h-[3lh] text-sm leading-relaxed text-muted sm:min-h-[2lh]">
        {views < threshold
          ? `Mai ai nevoie de ${quantity(threshold - views, "vizualizare", "vizualizări")} până la pragul de plată. Punctele vin de la prima sută.`
          : views > cap
            ? `Banii se opresc la plafonul de ${quantity(cap, "vizualizare", "vizualizări")}. Punctele cresc în continuare.`
            : `Un punct la 100 de vizualizări, plus ${quantity(campaign.campaign_points, "punct", "puncte")} pentru atingerea pragului. Bonusurile se adaugă separat.`}
      </p>
    </div>
  );
}

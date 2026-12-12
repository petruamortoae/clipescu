"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { gridEntrance } from "@/lib/motion/presets";
import { CampaignCard, quantity } from "./campaign-card";
import type { Campaign } from "./data";

export function Marketplace({ campaigns, memberships, canParticipate }: {
  campaigns: Campaign[];
  memberships: Record<string, string>;
  canParticipate: boolean;
}) {
  const [company, setCompany] = useState("");
  const [rate, setRate] = useState("");
  const [reward, setReward] = useState(false);
  const companies = new Map(campaigns.map((row) => [row.company_id, row.company]));
  const hasFilters = Boolean(company || rate || reward);
  const filtered = campaigns.filter((row) =>
    (!company || row.company_id === company) &&
    row.rate_per_1k_ron >= Number(rate) && (!reward || row.reward));
  const entrance = gridEntrance(filtered.length, useReducedMotion());

  function clearFilters() {
    setCompany("");
    setRate("");
    setReward(false);
  }

  return (
    <div className="space-y-6">
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto]">
        <label className="space-y-2 text-sm">
          <span>Companie</span>
          <select className="h-12 w-full rounded-xl border border-border bg-surface px-3 text-base text-text"
            value={company} onChange={(event) => setCompany(event.target.value)}>
            <option value="">Toate companiile</option>
            {[...companies].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label className="space-y-2 text-sm">
          <span>Tarif minim (lei la 1.000 de vizualizări)</span>
          <Input type="number" step="any" min={0} inputMode="decimal" placeholder="0" value={rate}
            className="h-12 bg-surface text-base" onChange={(event) => setRate(event.target.value)} />
        </label>
        <label className="flex min-h-12 cursor-pointer items-center gap-2 text-sm lg:px-3">
          <input type="checkbox" className="size-5 accent-primary" checked={reward}
            onChange={(event) => setReward(event.target.checked)} />
          Doar cu recompensă
        </label>
        <Button type="button" variant="secondary" className="h-12" disabled={!hasFilters} onClick={clearFilters}>
          Șterge filtrele
        </Button>
      </div>
      <p role="status" className="text-sm text-muted">
        {filtered.length ? quantity(filtered.length, "campanie", "campanii") :
          "Nicio campanie nu corespunde filtrelor alese."}
      </p>
      <motion.ul className="grid gap-6 md:grid-cols-2 xl:grid-cols-4" variants={entrance.parent} initial="hidden" animate="show">
        {filtered.map((campaign, index) => (
          <motion.li key={campaign.id} className="min-w-0" variants={entrance.item(index)}>
            <CampaignCard campaign={campaign} status={memberships[campaign.id]} canParticipate={canParticipate} />
          </motion.li>
        ))}
      </motion.ul>
    </div>
  );
}

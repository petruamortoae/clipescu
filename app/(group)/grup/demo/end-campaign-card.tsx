"use client";

import { Flag } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { endCampaign, type FinalResult } from "./actions";

type Campaign = { id: string; title: string; status: string };

/** Section 27.4: the impact bonus, then the final ranks. */
export function EndCampaignCard({ campaigns }: { campaigns: Campaign[] }) {
  const [id, setId] = useState(campaigns[0]?.id ?? "");
  const [asking, setAsking] = useState(false);
  const [final, setFinal] = useState<FinalResult["final"]>();
  const [pending, startTransition] = useTransition();
  const selected = campaigns.find((campaign) => campaign.id === id);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Finalul campaniei</CardTitle>
        <CardDescription>
          Clipperii cu scor superfan peste mediana campaniei primesc +25% la puncte. Apoi se
          stabilesc locurile finale.
        </CardDescription>
      </CardHeader>
      <label className="grid gap-2 text-sm text-muted">
        Campanie
        <select
          value={id}
          onChange={(event) => setId(event.target.value)}
          className="h-11 w-full min-w-0 rounded-xl border border-border bg-bg px-3 text-base text-text"
        >
          {campaigns.map(({ id, title, status }) => (
            <option key={id} value={id}>{title}{status === "ended" ? " · încheiată" : ""}</option>
          ))}
        </select>
      </label>
      <div aria-live="polite">
        {final && (
          <>
            <p className="text-muted">{final.title} s-a încheiat.</p>
            <ol className="mt-3 divide-y divide-border border-y border-border tabular-nums">
              {final.ranking.slice(0, 10).map(({ name, points, rank, bonus }) => (
                <li key={rank} className="flex items-baseline gap-3 py-2">
                  <span className="w-6 shrink-0 text-muted">{rank}</span>
                  <span className="min-w-0 flex-1 truncate">{name}</span>
                  {bonus > 0 && <span className="text-sm text-primary">+{bonus.toLocaleString("ro-RO")}</span>}
                  <strong className="shrink-0">{points.toLocaleString("ro-RO")} pct.</strong>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
      <Button variant="secondary" className="mt-auto w-fit" disabled={!selected} onClick={() => setAsking(true)}>
        <Flag aria-hidden />
        Încheie campania
      </Button>
      <Dialog open={asking} onOpenChange={(open) => !pending && setAsking(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Închei campania „{selected?.title}”?</DialogTitle>
            <DialogDescription>
              Clipperii nu mai pot intra și nu mai pot încărca, iar locurile finale rămân fixe. În
              demo, „Resetează datele demo” redeschide campaniile NOVA, Radu K și Ilinca Dor.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost" disabled={pending}>Renunță</Button>
            </DialogClose>
            <Button
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const result: FinalResult = await endCampaign(id).catch(() => ({
                    error: "Nu am putut încheia campania. Verifică conexiunea.",
                  }));
                  if (result.error) return void toast.error(result.error);
                  setFinal(result.final);
                  setAsking(false);
                })
              }
            >
              {pending ? "Se încheie…" : "Încheie"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

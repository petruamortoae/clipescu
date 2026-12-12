import Link from "next/link";
import { Gift, Shirt, Ticket, TicketCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { rows } from "@/lib/points/activity";
import { rewardEligible } from "@/lib/points/rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireClipper, totalsFor } from "../panou/data";
import { rewardTitle } from "./title";
import { Claim } from "./claim";

export const metadata = { title: "Recompense" };

export default async function RewardsPage() {
  const { db, viewer } = await requireClipper();
  const [totals, catalog] = await Promise.all([
    totalsFor(db, viewer.id),
    db.from("rewards").select("id, title, description, min_level, cost_points, stock").order("cost_points"),
  ]);
  const rewards = rows(catalog);
  const claims = rewards.length ? rows(await createAdminClient().from("reward_claims")
    .select("reward_id, clipper_id").in("reward_id", rewards.map((item) => item.id)).neq("status", "rejected")) : [];

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
      <PageHeader title="Recompense" description="Banii sunt plata ta. Recompensele sunt bonusul pentru clipuri bune."
        actions={<Button asChild variant="secondary"><Link href="/panou">Panoul meu</Link></Button>} />
      <p className="text-lg font-semibold">
        {totals.level.level === "Platina" ? "Platină" : totals.level.level} · {totals.points.toLocaleString("ro-RO")} pct.
      </p>
      {!rewards.length ? <EmptyState title="Nu sunt recompense disponibile acum." icon={Gift} /> : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rewards.map((item) => {
            const eligible = rewardEligible(totals.points, item.min_level, item.cost_points);
            const reservations = claims.filter((claim) => claim.reward_id === item.id);
            const claimed = reservations.some((claim) => claim.clipper_id === viewer.id);
            const left = Math.max(0, item.stock - reservations.length);
            const Icon = item.title.startsWith("Tricou") ? Shirt : item.title.startsWith("Bilet") ? Ticket : TicketCheck;
            const label = claimed ? "Revendicată" : !left ? "Stoc epuizat" : !eligible ? "Încă blocată" : null;
            return (
              <li key={item.id}>
                <Card className="h-full min-w-0 wrap-anywhere">
                  <div className="flex items-center justify-between gap-2">
                    <span className="grid size-14 place-items-center rounded-card bg-primary/10 text-primary">
                      <Icon aria-hidden size={28} />
                    </span>
                    <Badge>{item.min_level === "Platina" ? "Platină" : item.min_level}</Badge>
                  </div>
                  <h2 className="text-xl font-bold">{rewardTitle(item.title)}</h2>
                  <p className="text-sm text-muted">{item.description}</p>
                  <p className="flex flex-wrap items-baseline justify-between gap-2">
                    <strong>{item.cost_points.toLocaleString("ro-RO")} pct.</strong>
                    <span className="text-sm text-muted">În stoc · {left}</span>
                  </p>
                  <Claim id={item.id} label={label} />
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

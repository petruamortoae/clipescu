import { CirclePause } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { rows } from "@/lib/points/activity";
import { dayString } from "@/lib/points/rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireGroup } from "../_lib/access";
import { EndCampaignCard } from "./end-campaign-card";
import { MidnightCard } from "./midnight-card";
import { ResetCard } from "./reset-card";
import { SimulatorCard } from "./simulator-card";
import { noStreakEnds, STALE_DEMO } from "./streak";

export const metadata: Metadata = { title: "Demo" };

// P5.3
export default async function DemoPage() {
  await requireGroup();
  // An ended one stays in the list: its bonus or ranks may have stopped halfway.
  // Oldest first: the seeded campaigns are the ones the simulator moves.
  const db = createAdminClient();
  const campaigns = rows(await db.from("campaigns").select("id, code, title, status")
    .in("status", ["live", "ended"]).order("status").order("created_at").order("id"));
  // Read only where the card shows. A failed check must not take the whole page down.
  const stale = process.env.DEMO_MODE === "true" &&
    await noStreakEnds(dayString(new Date()), db).catch(() => false);
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8">
      <PageHeader title="Regia demo-ului" description="De aici pornești cifrele live și o iei de la capăt." />
      {process.env.DEMO_MODE === "true" ? (
        <div className="grid gap-5 md:grid-cols-2">
          <SimulatorCard campaigns={campaigns.filter(({ status }) => status === "live")} />
          <MidnightCard staleWarning={stale ? STALE_DEMO : null} />
          <EndCampaignCard campaigns={campaigns} />
          <ResetCard />
        </div>
      ) : (
        <EmptyState icon={CirclePause} title="Modul demo e oprit." />
      )}
    </main>
  );
}

import { CirclePause } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireGroup } from "../_lib/access";
import { ResetCard } from "./reset-card";
import { SimulatorCard } from "./simulator-card";

export const metadata: Metadata = { title: "Demo" };

// P5.3
export default async function DemoPage() {
  await requireGroup();
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8">
      <PageHeader title="Regia demo-ului" description="De aici pornești cifrele live și o iei de la capăt." />
      {process.env.DEMO_MODE === "true" ? (
        <div className="grid gap-5 md:grid-cols-2">
          <SimulatorCard />
          <ResetCard />
        </div>
      ) : (
        <EmptyState icon={CirclePause} title="Modul demo e oprit." />
      )}
    </main>
  );
}

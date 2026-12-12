import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { requireStaff } from "../../_lib/access";
import { CampaignForm } from "./campaign-form";

export const metadata: Metadata = { title: "Campanie nouă" };

export default async function NewCampaignPage() {
  const { profile } = await requireStaff();
  // A campaign belongs to a company, and the group admin has none.
  if (!profile.company_id) redirect("/companie");
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
      <Link
        href="/companie"
        className="flex min-h-11 w-fit items-center gap-2 text-sm text-muted transition-colors hover:text-text"
      >
        <ArrowLeft aria-hidden className="size-4" />
        Campanii
      </Link>
      <PageHeader title="Campanie nouă" description="După ce o salvezi, urci filmarea." />
      <CampaignForm />
    </main>
  );
}

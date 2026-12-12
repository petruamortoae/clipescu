import { ArrowRight, Clapperboard } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireStaff } from "./_lib/access";

export const metadata: Metadata = { title: "Campanii" };

// P1 needs only a way into each campaign. Budget, spend and the create form are P4.11.
export default async function CompanyPage() {
  const { supabase, profile } = await requireStaff();
  let query = supabase
    .from("campaigns")
    .select("id, code, title, artist_name, status")
    .order("created_at")
    .order("code");
  // Live campaigns of other companies are public, so RLS alone would list them too.
  if (profile.role === "company") {
    if (!profile.company_id) throw new Error("Company user without a company");
    query = query.eq("company_id", profile.company_id);
  }
  const { data: campaigns, error } = await query;
  if (error) throw new Error(error.message);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8">
      <PageHeader
        title="Campanii"
        description="Urci filmarea o singură dată. Clipurile se taie singure."
      />
      {campaigns.length === 0 ? (
        <EmptyState icon={Clapperboard} title="Nu ai nicio campanie încă." />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {campaigns.map((campaign) => (
            <li key={campaign.id} className="flex">
              <Card asChild interactive className="flex-1">
                <Link href={`/companie/campanii/${campaign.id}/${campaign.status === "draft" ? "material" : "biblioteca"}`}>
                  <div className="flex items-center justify-between gap-3">
                    <StatusBadge status={campaign.status} />
                    <span className="text-sm text-muted">{campaign.code}</span>
                  </div>
                  <CardHeader>
                    <CardTitle>{campaign.title}</CardTitle>
                    <CardDescription>{campaign.artist_name}</CardDescription>
                  </CardHeader>
                  <span className="mt-auto flex items-center gap-2 text-sm font-medium text-primary">
                    {campaign.status === "draft"
                      ? "Încarcă material"
                      : campaign.status === "library_review"
                        ? "Aprobă clipurile"
                        : "Vezi biblioteca"}
                    <ArrowRight aria-hidden className="size-4" />
                  </span>
                </Link>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

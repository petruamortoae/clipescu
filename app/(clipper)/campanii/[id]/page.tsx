import { PageHeader } from "@/components/ui/page-header";

// Placeholder. Owner: Alex.
export default async function CampaignPage({ params }: PageProps<"/campanii/[id]">) {
  const { id } = await params;
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <PageHeader title="Campanie" description={id} />
    </main>
  );
}

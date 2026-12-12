import { PageHeader } from "@/components/ui/page-header";

// Placeholder. Owner: Alex.
export default async function LeaderboardPage({ params }: PageProps<"/clasament/[code]">) {
  const { code } = await params;
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <PageHeader title="Clasament" description={code} />
    </main>
  );
}

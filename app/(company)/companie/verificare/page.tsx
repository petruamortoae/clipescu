import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { requireStaff } from "../_lib/access";
import { loadQueue } from "./data";
import { ReviewQueue } from "./review-queue";

export const metadata: Metadata = { title: "Verificare" };

export default async function ReviewPage() {
  const { supabase } = await requireStaff();
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8">
      <PageHeader
        title="Verificare"
        description="AI-ul decide singur ce e clar. Aici ajung doar clipurile la care are dubii și cele contestate."
      />
      <ReviewQueue queue={await loadQueue(supabase)} />
    </main>
  );
}

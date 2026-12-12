"use client";

import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { listen } from "@/lib/supabase/listen";
import { regenerateBrief } from "./actions";

/** `writing`: the worker has a brief job for this artist. The page updates when it ends. */
export function RegenerateButton({ slug, writing }: { slug: string; writing: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!writing) return;
    const stop = listen((supabase) =>
      supabase
        .channel(`brief-${slug}`)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "jobs" }, () =>
          router.refresh(),
        ),
    );
    const timer = setInterval(() => router.refresh(), 15_000);
    return () => {
      clearInterval(timer);
      stop();
    };
  }, [writing, slug, router]);

  return (
    <Button
      variant="secondary"
      disabled={writing || pending}
      onClick={() =>
        startTransition(async () => {
          const { error } = await regenerateBrief(slug).catch(() => ({
            error: "Nu am putut porni brief-ul. Verifică conexiunea.",
          }));
          if (error) toast.error(error);
          else router.refresh();
        })
      }
    >
      <RefreshCw aria-hidden />
      {writing || pending ? "Se scrie…" : "Regenerează"}
    </Button>
  );
}

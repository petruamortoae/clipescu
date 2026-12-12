"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { listen } from "@/lib/supabase/listen";

/** Loads the page's data again when a row of the table changes. `filter`: "column=eq.value". */
export function useLiveRefresh(
  table: "submissions" | "jobs" | "campaign_members",
  filter?: string,
): void {
  const router = useRouter();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 300);
    };
    const stop = listen(
      (supabase) =>
        supabase
          .channel(`live-${table}-${filter ?? "all"}`)
          .on("postgres_changes", { event: "*", schema: "public", table, filter }, soon),
      soon,
    );
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [router, table, filter]);
}

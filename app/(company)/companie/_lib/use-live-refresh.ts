"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

/** Loads the page's data again when a row of the table changes. `filter`: "column=eq.value". */
export function useLiveRefresh(
  table: "submissions" | "jobs" | "campaign_members",
  filter?: string,
): void {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 300);
    };
    const channel = supabase
      .channel(`live-${table}-${filter ?? "all"}`)
      .on("postgres_changes", { event: "*", schema: "public", table, filter }, soon)
      .subscribe((status) => {
        // What changed between the page load and now.
        if (status === "SUBSCRIBED") soon();
      });
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [router, table, filter]);
}

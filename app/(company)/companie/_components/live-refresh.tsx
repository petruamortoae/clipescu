"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { listen } from "@/lib/supabase/listen";

/** The simulator writes every 2 seconds. These pages read many tables, so they follow slower. */
const EVERY_MS = 5000;

/** Reads the page again while the numbers of its campaigns move. Shows nothing. */
export function LiveRefresh({ campaignId }: { campaignId?: string }) {
  const router = useRouter();
  useEffect(() => {
    let timer: number | undefined;
    const schedule = () => {
      timer ??= window.setTimeout(() => {
        timer = undefined;
        if (!document.hidden) router.refresh();
      }, EVERY_MS);
    };
    const leave = listen((db) =>
      db.channel(`numbers:${campaignId ?? "all"}`)
        .on("postgres_changes", {
          event: "*", schema: "public", table: "clipper_stats",
          filter: campaignId ? `campaign_id=eq.${campaignId}` : undefined,
        }, schedule));
    return () => {
      window.clearTimeout(timer);
      leave();
    };
  }, [campaignId, router]);
  return null;
}

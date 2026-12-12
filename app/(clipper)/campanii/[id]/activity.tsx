"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { CampaignDetails } from "../data";

// Keep the subscription mounted when the user switches tabs. Refresh from the
// server instead of trusting realtime payloads for downloads, limits or verdicts.
export function CampaignActivity({ campaignId, details }: { campaignId: string; details: CampaignDetails }) {
  const router = useRouter();
  const { clipperId, nextCheckMs, promptCount, dayEnd } = details;
  const waiting = details.requests.some((row) => row.status !== "failed") ||
    details.submissions.some((row) => row.status === "uploaded" || row.status === "reviewing");
  const watching = waiting || details.submissions.some((row) => row.status === "human_review");
  const rankedIds = details.standings.map((row) => row.clipper_id).join(",");
  useEffect(() => {
    const db = createClient();
    const ranked = new Set(rankedIds.split(","));
    let timer: number | undefined;
    const refresh = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => router.refresh(), 150);
    };
    const channel = db.channel("ranking:" + campaignId)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "clipper_stats", filter: "campaign_id=eq." + campaignId,
      }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "clipper_achievements" },
        ({ new: row }) => { if ("clipper_id" in row && ranked.has(String(row.clipper_id))) refresh(); })
      .subscribe();
    return () => {
      window.clearTimeout(timer);
      void db.removeChannel(channel);
    };
  }, [router, campaignId, rankedIds]);
  const missingClean = details.status === "accepted"
    ? details.clips.filter((clip) => !clip.clean).map((clip) => clip.id).join(",")
    : "";

  useEffect(() => {
    // The worker can publish the clean export after the approval event.
    // Only poll briefly to cover a missed update. Realtime remains subscribed.
    if (!missingClean) return;
    const retries = [3000, 8000, 18000, 38000].map((ms) =>
      window.setTimeout(() => { if (!document.hidden) router.refresh(); }, ms));
    return () => retries.forEach((timer) => window.clearTimeout(timer));
  }, [missingClean, router]);

  useEffect(() => {
    if (!clipperId) return;
    const db = createClient();
    let active = true;
    const refresh = () => {
      if (active && !document.hidden) router.refresh();
    };
    const channel = db.channel("clips:" + campaignId + ":" + clipperId)
      .on("postgres_changes", {
        schema: "public", table: "library_clips", event: "*", filter: "campaign_id=eq." + campaignId,
      }, ({ new: row }) => {
        if ("status" in row && (row.status === "approved" || row.requested_by === clipperId)) refresh();
      })
      .on("postgres_changes", {
        schema: "public", table: "submissions", event: "*", filter: "clipper_id=eq." + clipperId,
      }, ({ new: row }) => {
        if ("campaign_id" in row && row.campaign_id === campaignId) refresh();
      })
      .subscribe((state) => {
        if (state === "SUBSCRIBED" && watching) refresh();
      });
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    // Reconcile missed events and recheck queue membership if the worker starts.
    const poll = watching ? window.setInterval(refresh, waiting ? 15000 : 60000) : undefined;
    return () => {
      active = false;
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      void db.removeChannel(channel);
    };
  }, [campaignId, clipperId, router, waiting, watching]);

  useEffect(() => {
    // At 60s ask the server again. A running job must never show the queue warning.
    if (nextCheckMs === null) return;
    const timeout = window.setTimeout(() => router.refresh(), nextCheckMs);
    return () => window.clearTimeout(timeout);
  }, [nextCheckMs, router]);

  useEffect(() => {
    const untilReset = Date.parse(dayEnd) - Date.now();
    if (!promptCount || untilReset <= 0) return;
    const timeout = window.setTimeout(() => router.refresh(), untilReset + 1000);
    return () => window.clearTimeout(timeout);
  }, [promptCount, dayEnd, router]);

  return null;
}

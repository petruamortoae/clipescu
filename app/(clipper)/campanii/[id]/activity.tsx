"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { listen } from "@/lib/supabase/listen";
import type { CampaignDetails } from "../data";

/** The ranking of the campaign is refreshed at most this often. */
const RANKING_EVERY_MS = 12_000;

// Keep the subscription mounted when the user switches tabs. Refresh from the
// server instead of trusting realtime payloads for downloads, limits or verdicts.
export function CampaignActivity({ campaignId, details }: { campaignId: string; details: CampaignDetails }) {
  const router = useRouter();
  const { clipperId, nextCheckMs, promptAttempts, dayEnd } = details;
  const waiting = details.requests.some((row) => row.status !== "failed") ||
    details.submissions.some((row) => row.status === "uploaded" || row.status === "reviewing");
  const watching = waiting || details.submissions.some((row) => row.status === "human_review");
  const rankedIds = details.standings.map((row) => row.clipper_id).join(",");
  // Survives the effect running again when the order of the ranking changes.
  const lastRanking = useRef(0);
  // A change that still waits for its refresh. In a ref for the same reason: the refresh
  // itself can change the order, and the new effect must not forget what the old one owed.
  const rankingChanged = useRef(false);
  useEffect(() => {
    const ranked = new Set(rankedIds.split(","));
    let timer: number | undefined;
    // The simulator moves clipper_stats every 2 s. The whole page renders again on a
    // refresh, so the ranking follows at most once in RANKING_EVERY_MS, never in a hidden tab.
    const run = () => {
      timer = undefined;
      if (document.hidden || !rankingChanged.current) return;
      rankingChanged.current = false;
      lastRanking.current = Date.now();
      router.refresh();
    };
    const refresh = () => {
      rankingChanged.current = true;
      if (document.hidden || timer !== undefined) return;
      timer = window.setTimeout(run, Math.max(150, lastRanking.current + RANKING_EVERY_MS - Date.now()));
    };
    // Back in the tab: one refresh, only if something moved meanwhile.
    const visible = () => { if (rankingChanged.current) refresh(); };
    // Left over from the effect before this one.
    if (rankingChanged.current) refresh();
    const leave = listen((db) => db.channel("ranking:" + campaignId)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "clipper_stats", filter: "campaign_id=eq." + campaignId,
      }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "clipper_achievements" },
        ({ new: row }) => { if ("clipper_id" in row && ranked.has(String(row.clipper_id))) refresh(); }));
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", visible);
      leave();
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
    let active = true;
    const refresh = () => {
      if (active && !document.hidden) router.refresh();
    };
    const leave = listen((db) => db.channel("clips:" + campaignId + ":" + clipperId)
      .on("postgres_changes", {
        schema: "public", table: "library_clips", event: "*", filter: "campaign_id=eq." + campaignId,
      }, ({ new: row }) => {
        if ("status" in row && (row.status === "approved" || row.requested_by === clipperId)) refresh();
      })
      .on("postgres_changes", {
        schema: "public", table: "submissions", event: "*", filter: "clipper_id=eq." + clipperId,
      }, ({ new: row }) => {
        if ("campaign_id" in row && row.campaign_id === campaignId) refresh();
      }), () => { if (watching) refresh(); });
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    // Reconcile missed events and recheck queue membership if the worker starts.
    const poll = watching ? window.setInterval(refresh, waiting ? 15000 : 60000) : undefined;
    return () => {
      active = false;
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      leave();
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
    if (!promptAttempts || untilReset <= 0) return;
    const timeout = window.setTimeout(() => router.refresh(), untilReset + 1000);
    return () => window.clearTimeout(timeout);
  }, [promptAttempts, dayEnd, router]);

  return null;
}

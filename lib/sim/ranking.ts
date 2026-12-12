"use client";

import { useEffect, useState } from "react";
import type { Tables } from "@/types/database";
import { createClient } from "@/lib/supabase/client";

export type Entry = Pick<Tables<"clipper_stats">, "clipper_id" | "display_name" | "level" |
  "verified_views" | "points" | "superfan_score">;

export function compareEntries(a: Entry, b: Entry) {
  return b.points - a.points || b.verified_views - a.verified_views || a.clipper_id.localeCompare(b.clipper_id);
}

/** `guests`: who is already in the game when the page opens, newest first. */
export function useRanking(campaignId: string, initial: Entry[], guests: string[] = []) {
  const [ranking, setRanking] = useState(() => ({
    entries: initial, previous: initial.map((r) => r.clipper_id), newcomers: guests,
  }));
  const [connected, setConnected] = useState(false);

  // Who was already playing. A demo reset empties the board for a moment; they are not new after it.
  const [regulars] = useState(() => new Set(initial.map((r) => r.clipper_id).filter((id) => !guests.includes(id))));

  useEffect(() => {
    const db = createClient();
    let active = true;
    let reading = false;
    let again = false;
    let timer: number | undefined;
    let lastRead = 0;
    let subscribed = false;

    // A simulator tick can change every row. Coalesce the burst into a single
    // authoritative read so that all phones see the same tie-break order.
    async function read() {
      if (!active || document.hidden) return;
      if (reading) { again = true; return; }
      reading = true;
      try {
        const { data, error } = await db.from("clipper_stats")
          .select("clipper_id, display_name, level, verified_views, points, superfan_score")
          .eq("campaign_id", campaignId);
        if (!active) return;
        if (error) { setConnected(false); return; }
        lastRead = Date.now();
        setConnected(subscribed);
        const entries = [...data].sort(compareEntries);
        setRanking((last) => {
          const previous = last.entries.map((r) => r.clipper_id);
          const known = new Set(previous);
          const added = entries
            .filter((row) => !known.has(row.clipper_id) && !regulars.has(row.clipper_id)).map((row) => row.clipper_id);
          return { entries, previous, newcomers: [...new Set([...added, ...last.newcomers])] };
        });
      } catch {
        if (active) setConnected(false);
      } finally {
        reading = false;
        if (again) { again = false; schedule(); }
      }
    }
    function schedule() {
      if (!active || timer !== undefined) return;
      timer = window.setTimeout(() => { timer = undefined; void read(); }, 120);
    }

    const channel = db.channel("standings:" + campaignId)
      .on("postgres_changes", {
        schema: "public", table: "clipper_stats", event: "*", filter: "campaign_id=eq." + campaignId,
      }, schedule)
      .subscribe((state) => {
        if (!active) return;
        subscribed = state === "SUBSCRIBED";
        setConnected(subscribed);
        if (subscribed) void read();
      });
    const poll = window.setInterval(() => {
      if (!subscribed || Date.now() - lastRead >= 5000) void read();
    }, 3000);
    window.addEventListener("online", read);
    document.addEventListener("visibilitychange", read);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.clearInterval(poll);
      window.removeEventListener("online", read);
      document.removeEventListener("visibilitychange", read);
      void db.removeChannel(channel);
    };
  }, [campaignId, regulars]);

  return { ...ranking, connected };
}

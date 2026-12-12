"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { listen } from "@/app/(company)/companie/_lib/listen";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

/** Realtime does the live part. This catches events lost while the network was down. */
const RESYNC_MS = 15_000;

/**
 * Data of one campaign that follows the worker: loaded again when a clip of the
 * campaign or a job changes, and every 15 seconds while `isActive(data)`.
 * `load` and `isActive` must be functions defined outside the component.
 */
export function useLiveClips<T>(
  campaignId: string,
  initial: T,
  load: (supabase: SupabaseClient<Database>, campaignId: string) => Promise<T>,
  isActive: (data: T) => boolean,
) {
  const [supabase] = useState(createClient);
  const [data, setData] = useState(initial);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latest.current;
    try {
      const next = await load(supabase, campaignId);
      // Answers can arrive out of order; only the newest request counts.
      if (request === latest.current) setData(next);
    } catch {
      // Offline for a moment. The next event or resync brings the page up to date.
    }
  }, [supabase, campaignId, load]);

  /** Shows a change that is already saved. Loads that started before it are ignored. */
  const patch = useCallback((change: (data: T) => T) => {
    latest.current++;
    setData(change);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Ten clips change within seconds, so events are grouped.
    const soon = () => {
      clearTimeout(timer);
      timer = setTimeout(refresh, 250);
    };
    const stop = listen(
      (client) =>
        client
          .channel(`campaign-${campaignId}`)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "library_clips", filter: `campaign_id=eq.${campaignId}` },
            soon,
          )
          .on("postgres_changes", { event: "*", schema: "public", table: "jobs" }, soon),
      soon,
    );
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [campaignId, refresh]);

  const active = isActive(data);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(refresh, RESYNC_MS);
    return () => clearInterval(timer);
  }, [active, refresh]);

  return { data, active, refresh, patch };
}

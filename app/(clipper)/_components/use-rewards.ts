"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isTrophy, type TrophyCode } from "@/lib/achievements/catalogue";
import { ACHIEVEMENT_MS, BONUS_MS } from "@/lib/motion/presets";
import { createClient } from "@/lib/supabase/client";
import { listen } from "@/lib/supabase/listen";
import type { Json } from "@/types/database";

export type Reward =
  | { id: string; kind: "points"; source: string; points: number; label: string }
  | { id: string; kind: "achievement"; code: TrophyCode; tier: number; previous: number; share: number | null };

/** Rewards asked for at once. More than these come when the first ones are seen. */
const BATCH = 20;

type Row = { id: string; kind: string; payload: Json };
function read({ id, kind, payload }: Row, shares: Map<string, number>): Reward | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const { source, points, streak, mission, code, tier, previous_tier } = payload;
  if (kind === "points" && typeof points === "number" && typeof source === "string") {
    const label = source === "streak_bonus" ? `Bonus de serie, ziua ${streak}`
      : source === "mission" ? `Misiune · ${mission ?? "îndeplinită"}`
        : source === "impact_bonus" ? "Bonus de impact la finalul campaniei" : "Puncte acordate";
    return { id, kind, source, points, label };
  }
  if (kind === "achievement" && typeof code === "string" && isTrophy(code) && typeof tier === "number" && tier >= 0 && tier <= 5) {
    return { id, kind, code, tier, previous: typeof previous_tier === "number" ? previous_tier : -1,
      share: shares.get(code + tier) ?? null };
  }
  return null;
}

const onVisibility = (change: () => void) => {
  document.addEventListener("visibilitychange", change);
  return () => document.removeEventListener("visibilitychange", change);
};

/**
 * Section 25.4: every reward is a saved event. This plays the ones not seen yet, one after
 * another, and marks each as seen when it starts, so it plays once, also after a visit offline.
 */
export function useRewards(clipperId: string, initialPoints: number) {
  const router = useRouter();
  const [queue, setQueue] = useState<Reward[]>([]);
  const known = useRef(new Set<string>());
  const visible = useSyncExternalStore(onVisibility, () => !document.hidden, () => true);
  const current = visible ? queue.at(0) : undefined;
  const [points, setPoints] = useState(initialPoints);
  const [given, setGiven] = useState(initialPoints);
  if (given !== initialPoints) { setGiven(initialPoints); setPoints(initialPoints); }

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    const db = createClient();
    async function load() {
      const { data } = await db.from("clipper_events").select("id, kind, payload").eq("clipper_id", clipperId)
        .eq("seen", false).in("kind", ["points", "achievement"]).order("created_at").order("id").limit(BATCH);
      const unseen = data?.filter(({ id }) => !known.current.has(id)) ?? [];
      if (!active || !unseen.length) return;
      const rarity = unseen.some(({ kind }) => kind === "achievement") ? (await db.rpc("achievement_rarity")).data : null;
      if (!active) return;
      const shares = new Map(rarity?.map(({ code, tier, share }) => [code + tier, share]));
      // Another load can be running: each event enters the queue once.
      const fresh = unseen.filter(({ id }) => !known.current.has(id));
      fresh.forEach(({ id }) => known.current.add(id));
      setQueue((items) => [...items, ...fresh.flatMap((row) => read(row, shares) ?? [])]);
    }
    async function total() {
      const { data } = await db.from("clipper_stats").select("points").eq("clipper_id", clipperId);
      if (active && data) setPoints(data.reduce((sum, row) => sum + row.points, 0));
    }
    const filter = "clipper_id=eq." + clipperId;
    // One recount writes several rows. One read for all of them.
    const soon = () => { timer ??= window.setTimeout(() => { timer = undefined; void total(); }, 250); };
    const leave = listen((client) => client.channel("rewards:" + clipperId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "clipper_events", filter }, () => void load())
      .on("postgres_changes", { event: "*", schema: "public", table: "clipper_stats", filter }, soon),
    () => { void load(); soon(); });
    // A phone that slept may have lost the connection without a word.
    const resume = () => { if (!document.hidden) { void load(); soon(); } };
    resume();
    document.addEventListener("visibilitychange", resume);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      leave();
    };
  }, [clipperId]);

  const next = useCallback(() => setQueue((items) => items.slice(1)), []);
  const { id, kind } = current ?? {};
  useEffect(() => {
    if (!id) return;
    const seen = createClient().from("clipper_events").update({ seen: true }).eq("id", id).then(() => {});
    const timer = window.setTimeout(next, kind === "achievement" ? ACHIEVEMENT_MS : BONUS_MS);
    return () => {
      window.clearTimeout(timer);
      // The page behind shows the new trophy or the claimed points.
      void Promise.resolve(seen).then(() => router.refresh());
    };
  }, [id, kind, next, router]);

  return { current, next, points };
}

"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isTrophy, type TrophyCode } from "@/lib/achievements/catalogue";
import { ACHIEVEMENT_MS, POINTS_MS } from "@/lib/motion/presets";
import { levels } from "@/lib/points/rules";
import { createClient } from "@/lib/supabase/client";
import { listen } from "@/lib/supabase/listen";
import type { Json } from "@/types/database";

export type Reward = { id: string; /** The event and its time: a demo reset brings the same id back. */ key: string } & (
  | { kind: "points"; source: string; points: number; label: string }
  | { kind: "accepted"; campaign: string; title: string }
  | { kind: "level"; level: string; /** What can be asked for from this level on. */ gifts: string[] }
  | { kind: "achievement"; code: TrophyCode; tier: number; previous: number; share: number | null });

/** Rewards asked for at once. More than these come when the first ones are seen. */
const BATCH = 20;

type Row = { id: string; kind: string; payload: Json; created_at: string | null };
const keyOf = ({ id, created_at }: Row) => id + created_at;

const SOURCES: Record<string, string> = {
  first_pass: "Clip aprobat din prima", campaign_clip: "Pragul campaniei atins",
  impact_bonus: "Bonus de impact la finalul campaniei",
};
/** These fill the screen, one at a time. */
const isBig = ({ kind }: Reward) => kind === "achievement" || kind === "level";
const MAX_GIFTS = 3;

type Gift = { title: string; min_level: string };
function read(row: Row, shares: Map<string, number>, gifts: Gift[]): Reward | null {
  const { id, kind, payload } = row;
  const key = keyOf(row);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const { source, points, streak, mission, code, tier, previous_tier, level, campaign_id, title } = payload;
  if (kind === "points" && typeof points === "number" && typeof source === "string") {
    const label = source === "streak_bonus" ? `Bonus de serie, ziua ${streak}`
      : source === "mission" ? `Misiune · ${mission ?? "îndeplinită"}`
        : SOURCES[source] ?? "Puncte acordate";
    return { id, key, kind, source, points, label };
  }
  if (kind === "accepted" && typeof campaign_id === "string" && typeof title === "string") {
    return { id, key, kind, campaign: campaign_id, title };
  }
  if (kind === "level_up" && levels.some(({ name }) => name === level)) {
    const own = gifts.filter((gift) => gift.min_level.replace("ă", "a") === level);
    return { id, key, kind: "level", level: String(level), gifts: own.slice(0, MAX_GIFTS).map((gift) => gift.title) };
  }
  if (kind === "achievement" && typeof code === "string" && isTrophy(code) && typeof tier === "number" && tier >= 0 && tier <= 5) {
    return { id, key, kind, code, tier, previous: typeof previous_tier === "number" ? previous_tier : -1,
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
 * another. Each is marked as seen right before it plays, so it plays once: not again after a
 * reload, and not in a second tab.
 */
export function useRewards(clipperId: string, initialPoints: number) {
  const router = useRouter();
  const [queue, setQueue] = useState<Reward[]>([]);
  const [current, setCurrent] = useState<Reward | null>(null);
  const known = useRef(new Set<string>());
  const more = useRef<(() => void) | null>(null);
  const claims = useRef(new Map<string, Promise<boolean>>());
  const visible = useSyncExternalStore(onVisibility, () => !document.hidden, () => true);
  const [points, setPoints] = useState(initialPoints);
  const [given, setGiven] = useState(initialPoints);
  if (given !== initialPoints) { setGiven(initialPoints); setPoints(initialPoints); }

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    const db = createClient();
    async function load() {
      const { data } = await db.from("clipper_events").select("id, kind, payload, created_at").eq("clipper_id", clipperId)
        .eq("seen", false).in("kind", ["points", "level_up", "achievement", "accepted"])
        .order("created_at").order("id").limit(BATCH);
      const unseen = data?.filter((row) => !known.current.has(keyOf(row))) ?? [];
      if (!active || !unseen.length) return;
      const [rarity, gifts] = await Promise.all([
        unseen.some(({ kind }) => kind === "achievement") ? db.rpc("achievement_rarity").then(({ data }) => data) : null,
        unseen.some(({ kind }) => kind === "level_up")
          ? db.from("rewards").select("title, min_level").gt("stock", 0).order("cost_points").then(({ data }) => data) : null,
      ]);
      if (!active) return;
      const shares = new Map(rarity?.map(({ code, tier, share }) => [code + tier, share]));
      // Another load can be running: each event enters the queue once.
      const fresh = unseen.filter((row) => !known.current.has(keyOf(row)));
      fresh.forEach((row) => known.current.add(keyOf(row)));
      setQueue((items) => [...items, ...fresh.flatMap((row) => read(row, shares, gifts ?? []) ?? [])]);
    }
    more.current = () => void load();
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

  // Only the tab that changes `seen` plays the reward.
  const head = visible && !current ? queue.at(0) : undefined;
  useEffect(() => {
    if (!head) return;
    let active = true;
    const claim = claims.current.get(head.key) ?? Promise.resolve(createClient().from("clipper_events")
      .update({ seen: true }).eq("id", head.id).eq("seen", false).select("id"))
      .then(({ data }) => data === null || data.length > 0);
    claims.current.set(head.key, claim);
    void claim.then((mine) => {
      if (!active) return;
      setQueue((items) => items.filter(({ key }) => key !== head.key));
      if (mine) setCurrent(head);
    });
    return () => { active = false; };
  }, [head]);

  // A batch was played to the end: the ones after it.
  const idle = !current && queue.length === 0;
  useEffect(() => {
    if (idle && known.current.size) more.current?.();
  }, [idle]);

  const next = useCallback(() => setCurrent(null), []);
  useEffect(() => {
    if (!current || !visible) return;
    const timer = window.setTimeout(next, isBig(current) ? ACHIEVEMENT_MS : POINTS_MS);
    return () => window.clearTimeout(timer);
  }, [current, visible, next]);
  // The page behind shows the new trophy or the claimed points.
  useEffect(() => {
    if (current) return () => router.refresh();
  }, [current, router]);

  /** Several trophies at the end of a campaign: one tap closes them all. They stay in the profile. */
  const waiting = queue.filter(isBig);
  function skipAll() {
    setQueue((items) => items.filter((item) => !isBig(item)));
    setCurrent(null);
    void createClient().from("clipper_events").update({ seen: true }).in("id", waiting.map(({ id }) => id)).then(() => {});
  }

  return { current, next, points, skipAll: waiting.length ? skipAll : undefined };
}

"use client";

import { useEffect, useRef } from "react";
import { toast } from "@/components/ui/toast";

/** Section 25.4: tells the clipper on this phone that they went up, and who they passed. */
export function useRankToast(rows: { clipper_id: string; display_name: string }[], clipperId: string | null) {
  const last = useRef<string[] | null>(null);
  useEffect(() => {
    const order = rows.map((row) => row.clipper_id);
    const before = last.current;
    last.current = order;
    if (!clipperId || !before) return;
    const from = before.indexOf(clipperId);
    const to = order.indexOf(clipperId);
    // Not on the list before: a first visit, or a demo reset.
    if (from < 0 || to < 0 || to >= from) return;
    // The ones above left the list: nobody was passed.
    if (!before.slice(0, from).some((id) => order.indexOf(id) > to)) return;
    const passed = rows.at(to + 1);
    const place = passed ? before.indexOf(passed.clipper_id) : -1;
    // One id: the simulator moves the list every 2 seconds, and only the last place matters.
    toast("Ai urcat pe locul " + (to + 1), {
      id: "rank", description: place >= 0 && place < from ? "Ai trecut de " + passed!.display_name : undefined,
    });
  }, [rows, clipperId]);
}

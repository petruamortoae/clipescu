"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { Clock3, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { lockOpen, unlockedArea, unlockSweep } from "@/lib/motion/presets";
import { createClient } from "@/lib/supabase/client";
import { listen } from "@/lib/supabase/listen";
import type { Campaign, Viewer } from "../data";
import { joinCampaign } from "./actions";

type Props = {
  campaign: Campaign;
  viewer: Viewer;
  status: string | null;
};

export function Membership({ campaign, viewer, status }: Props) {
  const { id, requires_approval: approval } = campaign;
  const [message, action, pending] = useActionState(joinCampaign.bind(null, id), null);
  const router = useRouter();
  // The lock opens when the answer arrives, not again on every visit.
  const [first] = useState(status);
  const reduced = useReducedMotion();
  const opened = status !== first && !reduced;
  const clipperId = viewer?.role === "clipper" ? viewer.id : null;

  useEffect(() => {
    if (!clipperId || status !== "requested") return;
    const db = createClient();
    let active = true;
    // Confirm the current row on (re)connect in case a decision arrived before subscription.
    const checkDecision = async () => {
      const { data, error } = await db.from("campaign_members").select("status")
        .eq("campaign_id", id).eq("clipper_id", clipperId).maybeSingle();
      if (active && !error && data?.status !== status) router.refresh();
    };

    const leave = listen((client) => client.channel(`application:${id}:${clipperId}`)
      .on("postgres_changes", {
        schema: "public", table: "campaign_members", event: "UPDATE", filter: `clipper_id=eq.${clipperId}`,
      }, ({ new: row }) => {
        if (active && row.campaign_id === id && row.status !== status) router.refresh();
      }), () => void checkDecision());

    window.addEventListener("focus", checkDecision);
    return () => {
      active = false;
      window.removeEventListener("focus", checkDecision);
      leave();
    };
  }, [clipperId, id, router, status]);

  if (status === "accepted") {
    return (
      <motion.p initial={opened ? "hidden" : false} animate="show" variants={unlockedArea} role="status"
        className="relative flex items-center gap-2 overflow-hidden rounded-card py-2 font-medium text-ok">
        {opened && <motion.span aria-hidden variants={unlockSweep}
          className="pointer-events-none absolute inset-0 bg-linear-to-r from-transparent via-primary/40 to-transparent" />}
        <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round">
          <motion.path variants={lockOpen} d="M7 11V7a5 5 0 0 1 10 0v4" />
          <rect x="4" y="11" width="16" height="10" rx="2" />
        </svg>
        {approval ? "Cererea ta a fost acceptată" : "Ești înscris în campanie"}
      </motion.p>
    );
  }
  if (status === "requested" || status === "rejected") {
    return (
      <div role="status" className="space-y-2">
        {status === "requested" ? (
          <p className="flex items-center gap-2 font-medium text-warn">
            <Clock3 size={18} aria-hidden /> Cererea ta așteaptă răspuns
          </p>
        ) : (
          <p className="font-medium text-danger">Cererea ta a fost respinsă.</p>
        )}
        <p className="text-sm text-muted">Poți viziona clipurile. Descărcările și încărcările sunt disponibile doar după acceptare.</p>
      </div>
    );
  }

  // Only clippers join campaigns. The other roles get the reason instead of a button that sends them away.
  if (viewer && viewer.role !== "clipper") {
    return (
      <p role="note" className="text-sm text-muted">
        {viewer.role === "company"
          ? "Ești autentificat cu un cont de companie. Doar clipperii pot intra în campanii."
          : "Ești autentificat cu un cont de administrator. Doar clipperii pot intra în campanii."}
      </p>
    );
  }
  if (!viewer) {
    // Sign-in comes back to this campaign instead of the list.
    const next = encodeURIComponent("/campanii/" + id);
    return (
      <div className="flex flex-col gap-3 sm:items-start">
        <Button asChild className="min-h-12 w-full sm:w-auto">
          <Link href={"/login?next=" + next}>
            {approval && <LockKeyhole size={16} aria-hidden />}
            {approval ? "Aplică la campanie" : "Intră în campanie"}
          </Link>
        </Button>
        <p className="text-sm text-muted">
          Intră în cont sau <Link className="font-medium text-primary" href={"/inregistrare?next=" + next}>creează unul</Link>, apoi revii la această campanie.
        </p>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3 sm:items-start">
      {approval && clipperId && (
        <label className="w-full max-w-xl space-y-2 text-sm">
          <span>Mesaj pentru organizator (opțional)</span>
          <Textarea name="note" rows={2} placeholder="Spune de ce vrei să participi." className="text-base" />
        </label>
      )}
      <Button type="submit" className="min-h-12 w-full sm:w-auto" disabled={pending}>
        {approval && <LockKeyhole size={16} aria-hidden />}
        {pending ? "Se trimite…" : approval ? "Aplică la campanie" : "Intră în campanie"}
      </Button>
      {message && <p role="alert" className="text-sm text-danger">{message}</p>}
    </form>
  );
}

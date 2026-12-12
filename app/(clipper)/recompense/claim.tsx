"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { claimReward } from "./actions";

export function Claim({ id, label }: { id: string; label: string | null }) {
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="mt-auto space-y-2" aria-live="polite">
      <Button className="min-h-12 w-full" disabled={!!label || pending} onClick={() => {
        setMessage("");
        start(async () => {
          try {
            setMessage(await claimReward(id) ?? "");
          } catch {
            setMessage("Verifică dacă cererea a fost salvată înainte să încerci din nou.");
          }
        });
      }}>
        {label || (pending ? "Se trimite…" : "Revendică")}
      </Button>
      {message && !label && <p className="text-sm text-warn">{message}</p>}
    </div>
  );
}

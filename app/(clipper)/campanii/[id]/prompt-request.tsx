"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { clipShimmer, MAX_ANIMATED_ITEMS, pageFade } from "@/lib/motion/presets";
import type { CampaignDetails } from "../data";
import { requestClip } from "./actions";
import { MAX_PROMPT_LENGTH, PROMPT_LIMIT, PROMPT_LIMIT_MESSAGE, SLOW_JOB_MESSAGE } from "./workflow";

export function PromptRequest({ campaignId, details }: { campaignId: string; details: CampaignDetails }) {
  const [prompt, setPrompt] = useState("");
  const [message, setMessage] = useState("");
  const [busy, start] = useTransition();
  const field = useRef<HTMLTextAreaElement>(null);
  const reduced = useReducedMotion();
  const accepted = details.status === "accepted";
  const limited = details.promptCount >= PROMPT_LIMIT;
  const disabled = !accepted || !details.clips.length || limited || busy;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || !prompt.trim()) return;
    setMessage("");
    start(async () => {
      try {
        const error = await requestClip({ campaignId, prompt });
        if (error) setMessage(error);
        else setPrompt("");
      } catch {
        setMessage("Conexiunea s-a întrerupt. Verifică lista înainte să încerci din nou.");
      }
    });
  }

  return (
    <div className="space-y-4">
      <Card className="border-primary/30">
        <form className="space-y-3" onSubmit={submit}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="clip-prompt" className="flex items-center gap-2 text-lg font-bold">
              <Sparkles aria-hidden size={20} className="text-primary" />
              Vrei un clip doar al tău?
            </label>
            {accepted && <Badge>{details.promptCount} din {PROMPT_LIMIT} cereri folosite azi</Badge>}
          </div>
          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-end">
            <Textarea id="clip-prompt" maxLength={MAX_PROMPT_LENGTH} ref={field} rows={2} className="min-w-0 flex-1 text-base"
              placeholder="De exemplu: doar momentele amuzante" required disabled={disabled}
              value={prompt} onChange={(event) => setPrompt(event.target.value)} />
            <Button className="min-h-12" type="submit" disabled={disabled || !prompt.trim()}>
              {busy ? "Se trimite…" : "Generează clipul meu"}
            </Button>
          </div>
          {!accepted ? (
            <p className="text-sm text-muted">Poți cere un clip după ce ești acceptat în campanie.</p>
          ) : limited ? (
            <p className="text-sm text-warn" role="status">{PROMPT_LIMIT_MESSAGE}</p>
          ) : !details.clips.length && (
            <p className="text-sm text-muted">Vei putea cere un clip după ce apare primul material aprobat.</p>
          )}
          {message && !limited && <p className="text-sm text-danger" role="alert">{message}</p>}
        </form>
      </Card>
      {details.requests.length > 0 && (
        <ul aria-live="polite" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {details.requests.map((row, index) => (
            <li key={row.id} className="min-w-0">
              <Card className="h-full items-start">
                {row.status === "failed" ? <StatusBadge status="failed" /> : (
                  <div className="flex items-center gap-3">
                    <motion.div aria-hidden className="skeleton h-16 w-10 rounded-lg" style={{ animation: "none" }}
                      initial="hidden" animate="show"
                      variants={index < MAX_ANIMATED_ITEMS ? (reduced ? pageFade : clipShimmer) : undefined} />
                    <Badge variant="accent">Se generează</Badge>
                  </div>
                )}
                <p className="wrap-anywhere">{row.prompt}</p>
                {row.delayed && <p className="text-sm text-warn">{SLOW_JOB_MESSAGE}</p>}
                {row.status === "failed" && (
                  <>
                    <p className="wrap-anywhere text-sm text-danger">{row.reason?.trim() || "Nu am putut genera clipul. Descrie alt moment din filmare."}</p>
                    {!disabled && (
                      <Button type="button" variant="secondary" className="mt-auto min-h-12"
                        onClick={() => {
                          setMessage("");
                          setPrompt((row.prompt ?? "").slice(0, MAX_PROMPT_LENGTH));
                          field.current?.focus();
                          field.current?.select();
                        }}>
                        Încearcă altă cerere
                      </Button>
                    )}
                  </>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

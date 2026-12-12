"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { Sparkles } from "lucide-react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { CampaignDetails } from "../data";
import { requestClip } from "./actions";
import { MAX_PROMPT_LENGTH, PAUSED_PROMPT_MESSAGE, PROMPT_ATTEMPT_LIMIT, PROMPT_ATTEMPT_MESSAGE, PROMPT_LIMIT, PROMPT_LIMIT_MESSAGE, SLOW_PROMPT_MESSAGE } from "./workflow";

const STEPS = ["În așteptare", "Alegem momentele", "Lipim colajul"];

/** The sound of the clip that is being made, and how far it is. */
function Making({ step }: { step: number }) {
  return (
    <div role="status" className="flex items-center gap-3">
      <span aria-hidden className="waveform">{Array.from({ length: 9 }, (_, bar) => <i key={bar} />)}</span>
      <span>
        <span className="block font-semibold">{STEPS[step - 1]}</span>
        <span className="text-sm text-muted">Pasul {step} din {STEPS.length}</span>
      </span>
    </div>
  );
}

export function PromptRequest({ campaignId, details }: { campaignId: string; details: CampaignDetails }) {
  const [prompt, setPrompt] = useState("");
  const [message, setMessage] = useState("");
  const [busy, start] = useTransition();
  const field = useRef<HTMLTextAreaElement>(null);
  const accepted = details.status === "accepted";
  // The server checks the ceiling of attempts first, so its message wins here too.
  const exhausted = details.promptAttempts >= PROMPT_ATTEMPT_LIMIT;
  const limited = exhausted || details.promptCount >= PROMPT_LIMIT;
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
              Ce momente vrei în colajul tău?
            </label>
            {accepted && <Badge>{details.promptCount} din {PROMPT_LIMIT} cereri folosite azi</Badge>}
          </div>
          <p id="clip-prompt-help" className="text-sm text-muted">Căutăm în filmarea campaniei, tăiem momentele care se potrivesc și le lipim. Nu adăugăm nimic din afara ei.</p>
          <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-end">
            <Textarea id="clip-prompt" aria-describedby="clip-prompt-help" maxLength={MAX_PROMPT_LENGTH} ref={field} rows={2} className="min-w-0 flex-1 text-base"
              placeholder="De exemplu: momentele amuzante" required disabled={disabled}
              value={prompt} onChange={(event) => setPrompt(event.target.value)} />
            <Button className="min-h-12" type="submit" disabled={disabled || !prompt.trim()}>
              {busy ? "Se trimite…" : "Fă colajul"}
            </Button>
          </div>
          {!accepted ? (
            <p className="text-sm text-muted">Poți cere un colaj după ce ești acceptat în campanie.</p>
          ) : limited ? (
            <p className="text-sm text-warn" role="status">{exhausted ? PROMPT_ATTEMPT_MESSAGE : PROMPT_LIMIT_MESSAGE}</p>
          ) : !details.clips.length && (
            <p className="text-sm text-muted">Vei putea cere un colaj după ce apare primul material aprobat.</p>
          )}
          {message && !limited && <p className="text-sm text-danger" role="alert">{message}</p>}
        </form>
      </Card>
      {details.requests.length > 0 && (
        <ul aria-live="polite" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {details.requests.map((row) => (
            <li key={row.id} className="min-w-0">
              <Card className="h-full items-start">
                {row.status === "failed" ? <StatusBadge status="failed" /> : <Making step={row.step} />}
                <p className="wrap-anywhere">{row.prompt}</p>
                {(row.paused || row.delayed) && (
                  <p className="text-sm text-warn">{row.paused ? PAUSED_PROMPT_MESSAGE : SLOW_PROMPT_MESSAGE}</p>
                )}
                {row.status === "failed" && (
                  <>
                    <p className="wrap-anywhere text-sm text-danger">{row.reason?.trim() || "Nu am putut face colajul. Descrie alte momente din filmare."}</p>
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

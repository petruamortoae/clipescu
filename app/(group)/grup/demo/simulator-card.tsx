"use client";

import { Pause, Play, Trophy } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LiveTable } from "./live-table";

/** Same rhythm as the big screen (PRD 03, A4.5). */
const TICK_MS = 2000;
/** A lost call or two must not stop the show. */
const MAX_FAILURES = 3;

type Props = { campaigns: { id: string; code: string; title: string }[] };

/** Calls the simulator every 2 seconds while it is on. A slow call delays the next one. */
export function SimulatorCard({ campaigns }: Props) {
  const [id, setId] = useState(campaigns[0]?.id ?? "");
  const campaign = campaigns.find((one) => one.id === id) ?? campaigns[0];
  const [running, setRunning] = useState(false);
  const [ticks, setTicks] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!running) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    const stop = (message: string) => {
      setError(message);
      setRunning(false);
    };
    async function tick() {
      const started = Date.now();
      const status = await fetch("/api/sim/tick", {
        method: "POST",
        signal: controller.signal,
      }).then(
        (response) => response.status,
        () => 0,
      );
      if (controller.signal.aborted) return;
      if (status >= 200 && status < 300) {
        failures = 0;
        setTicks((value) => value + 1);
      } else if (status === 501) {
        return stop("Simulatorul nu e construit încă.");
      } else if (status === 401 || status === 403) {
        return stop("Nu ai voie să pornești simulatorul. Intră din nou în cont.");
      } else if (++failures >= MAX_FAILURES) {
        return stop("Simulatorul nu răspunde. Verifică conexiunea și pornește-l din nou.");
      }
      timer = setTimeout(tick, Math.max(100, TICK_MS - (Date.now() - started)));
    }
    void tick();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [running]);

  return (
    <Card className="md:col-span-2">
      <div className="flex items-start justify-between gap-3">
        <CardHeader>
          <CardTitle>Simulatorul de vizualizări</CardTitle>
          <CardDescription>
            Vizualizările și punctele cresc la fiecare 2 secunde, în toate campaniile demo. Ține pagina
            asta deschisă cât merge.
          </CardDescription>
        </CardHeader>
        <Badge variant={running ? "ok" : "neutral"}>{running ? "Pornit" : "Oprit"}</Badge>
      </div>
      <p aria-live="polite" className={error ? "text-danger" : "text-muted"}>
        {error ?? (ticks > 0 ? `Actualizări trimise: ${ticks}` : "Nicio actualizare trimisă încă.")}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant={running ? "secondary" : "primary"}
          onClick={() => {
            setError(null);
            setRunning(!running);
          }}
        >
          {running ? <Pause aria-hidden /> : <Play aria-hidden />}
          {running ? "Oprește" : "Pornește simulatorul"}
        </Button>
        {campaign && (
          <Button asChild variant="ghost">
            <Link href={`/clasament/${campaign.code}?ecran=1&sim=1`} target="_blank"><Trophy aria-hidden />Ecran mare</Link>
          </Button>
        )}
      </div>
      {campaign && (
        <>
          <label className="grid max-w-md gap-2 text-sm text-muted">
            Clasamentul live
            <select
              value={campaign.id}
              onChange={(event) => setId(event.target.value)}
              className="h-11 w-full min-w-0 rounded-xl border border-border bg-bg px-3 text-base text-text"
            >
              {campaigns.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
            </select>
          </label>
          <LiveTable key={campaign.id} campaignId={campaign.id} />
        </>
      )}
    </Card>
  );
}

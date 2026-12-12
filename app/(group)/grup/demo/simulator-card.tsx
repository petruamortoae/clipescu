"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Same rhythm as the big screen (PRD 03, A4.5). */
const TICK_MS = 2000;
/** A lost call or two must not stop the show. */
const MAX_FAILURES = 3;

/** Calls the simulator every 2 seconds while it is on. A slow call delays the next one. */
export function SimulatorCard() {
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
    <Card>
      <div className="flex items-start justify-between gap-3">
        <CardHeader>
          <CardTitle>Simulatorul de vizualizări</CardTitle>
          <CardDescription>
            Cifrele cresc la fiecare 2 secunde. Ține pagina asta deschisă cât merge.
          </CardDescription>
        </CardHeader>
        <Badge variant={running ? "ok" : "neutral"}>{running ? "Pornit" : "Oprit"}</Badge>
      </div>
      <p aria-live="polite" className={error ? "text-danger" : "text-muted"}>
        {error ?? (ticks > 0 ? `Actualizări trimise: ${ticks}` : "Nicio actualizare trimisă încă.")}
      </p>
      <Button
        variant={running ? "secondary" : "primary"}
        className="mt-auto w-fit"
        onClick={() => {
          setError(null);
          setRunning(!running);
        }}
      >
        {running ? <Pause aria-hidden /> : <Play aria-hidden />}
        {running ? "Oprește" : "Pornește simulatorul"}
      </Button>
    </Card>
  );
}

"use client";

import { MoonStar } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { simulateMidnight, type MidnightResult } from "./actions";

/** Section 27.6: closes today now, so the streak bonus can be shown without waiting. */
export function MidnightCard({ staleWarning }: { staleWarning: string | null }) {
  const [result, setResult] = useState<MidnightResult | null>(null);
  // The answer of the action is newer than what the page saw when it loaded.
  const warning = result ? result.warning : staleWarning;
  const [pending, startTransition] = useTransition();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bonusul de serie</CardTitle>
        <CardDescription>
          Se dă la miezul nopții: ×1,2 la punctele zilei din a treia zi la rând cu un clip postat,
          ×1,5 din a șaptea. Butonul închide ziua de azi acum.
        </CardDescription>
      </CardHeader>
      {warning && !result?.error && <p role="status" className="text-warn">{warning}</p>}
      <div aria-live="polite" className={result?.error ? "text-danger" : "text-muted"}>
        {result?.error ?? (result && (
          <>
            <p>
              {!result.changed
                ? "Ziua de azi era deja închisă. Nu s-a schimbat nimic."
                : result.bonuses?.length
                  ? "Ziua de azi e închisă. Bonusuri acordate:"
                  : "Ziua de azi e închisă. Nimeni nu are o serie de 3 zile."}
            </p>
            <ul className="mt-3 divide-y divide-border border-y border-border tabular-nums empty:hidden">
              {result.bonuses?.map(({ id, name, points, streak, multiplier }) => (
                <li key={id} className="flex items-baseline justify-between gap-3 py-2">
                  <span className="min-w-0 truncate text-text">{name}</span>
                  <span className="shrink-0 text-sm">
                    ziua {streak} · ×{multiplier.toLocaleString("ro-RO")}{" "}
                    <strong className="ml-2 text-base text-primary">+{points.toLocaleString("ro-RO")}</strong>
                  </span>
                </li>
              ))}
            </ul>
          </>
        ))}
      </div>
      <Button
        className="mt-auto w-fit"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setResult(await simulateMidnight().catch(() => ({
              error: "Nu am putut închide ziua. Verifică conexiunea.",
            })));
          })
        }
      >
        <MoonStar aria-hidden />
        {pending ? "Se închide ziua…" : "Simulează miezul nopții"}
      </Button>
    </Card>
  );
}

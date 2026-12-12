"use client";

import { RotateCcw } from "lucide-react";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { resetDemo } from "./actions";

export function ResetCard() {
  const [asking, setAsking] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Datele demo</CardTitle>
        <CardDescription>
          Pune la loc cifrele pentru NOVA, Radu K și Ilinca Dor: clipuri, rezultate, comentarii,
          clipperi și cereri. Durează cam 15 secunde.
        </CardDescription>
      </CardHeader>
      <p className="text-muted">Filmările, biblioteca și clipurile încărcate de oameni rămân.</p>
      <Button variant="secondary" className="mt-auto w-fit" onClick={() => setAsking(true)}>
        <RotateCcw aria-hidden />
        Resetează datele demo
      </Button>
      <Dialog open={asking} onOpenChange={(open) => !pending && setAsking(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resetezi datele demo?</DialogTitle>
            <DialogDescription>
              Cifrele crescute de simulator și deciziile despre cererile demo se pierd.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost" disabled={pending}>
                Renunță
              </Button>
            </DialogClose>
            <Button
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const { error } = await resetDemo().catch(() => ({
                    error: "Nu am putut reseta datele. Verifică conexiunea.",
                  }));
                  if (error) toast.error(error);
                  else {
                    setAsking(false);
                    toast.success("Datele demo sunt ca la început.");
                  }
                })
              }
            >
              {pending ? "Se resetează…" : "Resetează"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

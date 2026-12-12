"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="cut-line text-4xl font-bold text-balance sm:text-5xl">S-a rupt filmul</h1>
      <p className="text-muted">Pagina nu s-a încărcat. Mai tragem o dublă?</p>
      <Button onClick={() => retry()}>Încearcă din nou</Button>
    </main>
  );
}

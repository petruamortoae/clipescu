import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Pagină negăsită" };

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <h1 className="cut-line text-4xl font-bold text-balance sm:text-5xl">Scena asta a fost tăiată</h1>
      <p className="text-muted">Pagina nu există sau s-a mutat la altă adresă.</p>
      <Button asChild>
        <Link href="/">Înapoi la început</Link>
      </Button>
    </main>
  );
}

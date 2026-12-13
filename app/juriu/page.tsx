import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, FileText, MonitorPlay, Scissors, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { enterAs } from "./actions";

export const metadata: Metadata = {
  title: "Clipescu pentru juriu",
  description: "Cum testezi Clipescu în 5 minute.",
  robots: { index: false, follow: false },
};

function Enter({ account, children, secondary }: { account: string; children: React.ReactNode; secondary?: boolean }) {
  return (
    <form action={enterAs}>
      <input type="hidden" name="account" value={account} />
      <Button type="submit" variant={secondary ? "secondary" : "primary"} className="min-h-12 w-full">
        {children} <ArrowRight aria-hidden />
      </Button>
    </form>
  );
}

export default async function JuryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const failed = (await searchParams).eroare !== undefined;
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-primary">HACKSTAGE 2026 · Fans &amp; Audience</p>
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-5xl">Clipescu pentru juriu</h1>
        <p className="text-muted">
          Compania filmează o dată. AI-ul taie filmarea în clipuri verticale, clipperii le editează în felul lor
          și le postează, iar compania plătește după vizualizări. De aici intri direct în conturile de test, fără parolă.
        </p>
      </header>

      {failed && (
        <p role="alert" className="rounded-card border border-border bg-surface p-4 text-sm">
          Nu am putut deschide contul. Încearcă din nou peste câteva secunde.
        </p>
      )}

      <Card className="gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Smartphone aria-hidden className="size-5 text-primary" /> 1. Ca public, de pe telefon (30 de secunde)</h2>
        <p className="text-sm text-muted">
          Alegi un nume, pornești un clip și apeși „Am postat”. Apari în clasament, în direct. Postarea e simulată:
          nu se publică nimic. Invitații joacă doar pe puncte.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Button className="min-h-12 w-full" asChild>
            <Link href="/join/NOVA1">Intră în campanie <ArrowRight aria-hidden /></Link>
          </Button>
          <Button variant="secondary" className="min-h-12 w-full" asChild>
            <Link href="/clasament/NOVA1?ecran=1"><MonitorPlay aria-hidden /> Ecranul mare</Link>
          </Button>
        </div>
      </Card>

      <Card className="gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Scissors aria-hidden className="size-5 text-primary" /> 2. Ca un clipper (2 minute)</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Deschide „NOVA: Miez de noapte” și apasă „Intră în campanie”.</li>
          <li>La „Ce momente vrei în colajul tău?” scrie „momentele amuzante” și apasă „Fă colajul”.</li>
          <li>Descarcă un clip, cu efecte sau fără. E punctul de plecare: clipperul îl editează în felul lui.</li>
          <li>În „Clipurile mele” încarcă versiunea finală, cu descrierea <span className="text-foreground">NOVA, „Miez de noapte” #ad</span>.</li>
          <li>Încearcă și fără #ad: clipul e respins și vezi motivul, regulă cu regulă.</li>
        </ol>
        <p className="text-sm text-muted">Dacă sunteți mai mulți, fiecare ia alt cont: sunt 3 colaje și 3 încărcări pe zi de cont.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Enter account="clipper1">Clipper 1</Enter>
          <Enter account="clipper2" secondary>Clipper 2</Enter>
          <Enter account="clipper3" secondary>Clipper 3</Enter>
        </div>
      </Card>

      <Card className="gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Building2 aria-hidden className="size-5 text-primary" /> 3. Ca o companie (2 minute)</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Vezi campania NOVA: Bibliotecă, Clipperi, Scor, apoi pagina Analytics.</li>
          <li>Te rugăm doar să te uiți la NOVA: e folosită în demo-ul de pe scenă.</li>
          <li>Ca să schimbi orice: „Campanie nouă”, apoi încarcă o filmare cu vorbire (MP4 sau MOV, cel mult 5 minute și 50 MB). Clipurile apar în aproximativ două minute.</li>
        </ol>
        <Enter account="companie">Intră ca firmă</Enter>
        <p className="text-sm text-muted">Ca să schimbi contul, ieși din cel curent (iconița din dreapta sus) și revino aici.</p>
      </Card>

      <Card className="gap-3">
        <h2 className="text-lg font-semibold">Ce e real și ce e simulat</h2>
        <p className="text-sm text-muted">
          Reale: tăierea clipurilor, colajele la cerere, verificarea pe 7 reguli, conturile, punctele și clasamentul live.
          Simulate: artiștii, postarea pe rețele, vizualizările și plățile. Tăierea și verificarea rulează pe laptopul
          echipei; dacă un clip așteaptă peste două minute, spune-ne și repornim.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Button variant="secondary" className="min-h-12 w-full" asChild>
            <a href="/Clipescu-prezentare.pdf"><FileText aria-hidden /> Prezentarea (PDF)</a>
          </Button>
          <Button variant="secondary" className="min-h-12 w-full" asChild>
            <Link href="/">Pagina principală <ArrowRight aria-hidden /></Link>
          </Button>
        </div>
      </Card>
    </main>
  );
}

import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Building2, FileText, MonitorPlay, Scissors, ShieldCheck, Smartphone, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { workerAlive } from "@/lib/worker-status";

export const metadata: Metadata = {
  title: "Clipescu pentru juriu",
  description: "Testează Clipescu în 5 pași.",
  robots: { index: false, follow: false },
};

// A new tab for every destination: the list of steps stays open.
const tab = { target: "_blank", rel: "noopener" } as const;

function Enter({ account, children, secondary }: { account: string; children: ReactNode; secondary?: boolean }) {
  return (
    <Button variant={secondary ? "secondary" : "primary"} className="min-h-12 w-full" asChild>
      {/* A plain link: the route signs in and redirects, prefetching it would sign in too. */}
      <a href={"/juriu/intra?cont=" + account} {...tab}>{children} <ArrowRight aria-hidden /></a>
    </Button>
  );
}

function Step({ n, icon, title, time, todo, children }: {
  n: number; icon: ReactNode; title: string; time: string; todo: ReactNode[]; children: ReactNode;
}) {
  return (
    <li>
      <Card className="gap-4 sm:flex-row sm:gap-6">
        <span aria-hidden className="flex size-14 shrink-0 items-center justify-center rounded-pill bg-primary text-2xl font-bold text-on-primary">{n}</span>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="flex items-center gap-2 text-xl font-bold [&_svg]:size-5 [&_svg]:text-primary">{icon} {title}</h2>
            <Badge>{time}</Badge>
          </div>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
            {todo.map((item, i) => <li key={i}>{item}</li>)}
          </ol>
          {children}
        </div>
      </Card>
    </li>
  );
}

const strong = (text: string) => <span className="font-semibold text-text">{text}</span>;

export default async function JuryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const failed = (await searchParams).eroare !== undefined;
  const alive = await workerAlive(await createClient()).catch(() => null);
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="ok">Site online</Badge>
          <Badge variant={alive ? "ok" : "warn"}>
            {alive ? "Prelucrarea AI e pornită" : alive === false ? "Prelucrarea AI e în pauză" : "Prelucrarea AI: stare necunoscută"}
          </Badge>
          <Badge>HACKSTAGE 2026 · Fans &amp; Audience</Badge>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-5xl">Testează Clipescu în 5 pași</h1>
        <p className="text-muted">
          Aplicația e online la clipescu.ro. Urmează pașii de mai jos, în ordine: fiecare buton deschide un tab nou,
          direct unde trebuie, fără parolă. Pagina aceasta rămâne deschisă. Durează în jur de 6 minute.
        </p>
      </header>

      {failed && (
        <p role="alert" className="rounded-card border border-border bg-surface p-4 text-sm">
          Nu am putut deschide contul. Încearcă din nou peste câteva secunde.
        </p>
      )}

      <ol className="flex flex-col gap-4">
        <Step n={1} icon={<Sparkles aria-hidden />} title="Joacă-te cu filmul de pe prima pagină" time="30 de secunde"
          todo={[
            <>Deschide prima pagină.</>,
            <>Apasă {strong("„Taie un clip”")} de câteva ori: filmarea se taie în clipuri, ca în aplicație.</>,
            <>Derulează în jos ca să vezi cum câștigă un clipper și clasamentul în direct.</>,
          ]}>
          <Button className="min-h-12 w-full sm:w-fit" asChild>
            <Link href="/" {...tab}>Deschide prima pagină <ArrowRight aria-hidden /></Link>
          </Button>
        </Step>

        <Step n={2} icon={<Smartphone aria-hidden />} title="Intră ca public, fără cont" time="30 de secunde"
          todo={[
            <>Apasă butonul de mai jos (merge cel mai bine de pe telefon).</>,
            <>Scrie un nume și apasă {strong("„Intră în campanie”")}.</>,
            <>Alege un clip, pornește-l și apasă {strong("„Am postat”")}. Nu se publică nimic.</>,
            <>Te vezi în clasament, în direct. Invitații joacă doar pe puncte.</>,
          ]}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button className="min-h-12 w-full" asChild>
              <Link href="/join/NOVA1" {...tab}>Intră în campania NOVA <ArrowRight aria-hidden /></Link>
            </Button>
            <Button variant="secondary" className="min-h-12 w-full" asChild>
              <Link href="/clasament/NOVA1?ecran=1" {...tab}><MonitorPlay aria-hidden /> Vezi ecranul mare</Link>
            </Button>
          </div>
        </Step>

        <Step n={3} icon={<Scissors aria-hidden />} title="Fii clipper: ia un clip și trimite-l la verificare" time="2 minute"
          todo={[
            <>Intră cu unul dintre conturile de mai jos (fiecare membru al juriului, alt cont).</>,
            <>Deschide {strong("„NOVA: Miez de noapte”")} și apasă {strong("„Intră în campanie”")}.</>,
            <>La „Ce momente vrei în colajul tău?” scrie {strong("momentele amuzante")} și apasă {strong("„Fă colajul”")}. Durează sub un minut.</>,
            <>Descarcă un clip. E punctul de plecare: clipperul îl editează în felul lui.</>,
            <>În fila {strong("„Clipurile mele”")} apasă „Încarcă versiunea finală”, alege fișierul și scrie descrierea {strong("NOVA, „Miez de noapte” #ad")}.</>,
            <>Primești verdictul celor 7 reguli. Încearcă și fără #ad: clipul e respins și vezi motivul.</>,
          ]}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Enter account="clipper1">Clipper 1</Enter>
            <Enter account="clipper2" secondary>Clipper 2</Enter>
            <Enter account="clipper3" secondary>Clipper 3</Enter>
          </div>
        </Step>

        <Step n={4} icon={<Building2 aria-hidden />} title="Fii compania: vezi campania și rezultatele" time="2 minute"
          todo={[
            <>Apasă butonul de mai jos: intri direct în contul firmei.</>,
            <>Deschide campania {strong("NOVA")}: filele Bibliotecă, Clipperi și Scor. Te rugăm doar să te uiți, e folosită pe scenă.</>,
            <>Deschide {strong("Verificare")} și {strong("Analytics")} din meniul de sus.</>,
            <>Opțional: {strong("„Campanie nouă”")}, apoi încarcă o filmare cu vorbire (MP4 sau MOV, cel mult 5 minute și 50 MB). Clipurile apar în aproximativ două minute.</>,
          ]}>
          <div className="sm:w-fit"><Enter account="companie">Intră ca firmă</Enter></div>
        </Step>

        <Step n={5} icon={<ShieldCheck aria-hidden />} title="Intră în admin: tot grupul, dintr-o privire" time="1 minut"
          todo={[
            <>Apasă butonul de mai jos: intri direct în panoul grupului.</>,
            <>Vezi toate companiile și campaniile, clipperii și coada de prelucrare (Joburi).</>,
            <>Pagina {strong("Demo")} pornește simulatorul de vizualizări. Te rugăm să nu resetezi datele.</>,
          ]}>
          <div className="sm:w-fit"><Enter account="admin">Intră ca administrator</Enter></div>
        </Step>
      </ol>
      <p className="text-sm text-muted">
        Un singur cont e activ o dată în browser: când intri cu alt rol, taburile deschise înainte trec pe contul nou.
      </p>

      <Card className="gap-3">
        <h2 className="text-lg font-semibold">Ce e real și ce e simulat</h2>
        <p className="text-sm text-muted">
          Reale: tăierea clipurilor, colajele la cerere, verificarea pe 7 reguli, conturile, punctele și clasamentul live.
          Simulate: artiștii, postarea pe rețele, vizualizările și plățile. Tăierea și verificarea rulează pe laptopul
          echipei; dacă un clip așteaptă peste două minute, spune-ne și repornim.
        </p>
        <Button variant="secondary" className="min-h-12 w-full sm:w-fit" asChild>
          <a href="/Clipescu-prezentare.pdf" {...tab}><FileText aria-hidden /> Prezentarea (PDF)</a>
        </Button>
      </Card>
    </main>
  );
}

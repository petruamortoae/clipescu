import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Building2, FileText, MonitorPlay, Scissors, ShieldCheck, Smartphone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { workerAlive } from "@/lib/worker-status";
import { enterAs } from "./actions";

export const metadata: Metadata = {
  title: "Clipescu pentru juriu",
  description: "Intră în fiecare parte a aplicației, dintr-un click.",
  robots: { index: false, follow: false },
};

function Enter({ account, children, secondary }: { account: string; children: ReactNode; secondary?: boolean }) {
  return (
    <form action={enterAs}>
      <input type="hidden" name="account" value={account} />
      <Button type="submit" variant={secondary ? "secondary" : "primary"} className="min-h-12 w-full">
        {children} <ArrowRight aria-hidden />
      </Button>
    </form>
  );
}

function Door({ icon, title, who, children, actions }: {
  icon: ReactNode; title: string; who: string; children: ReactNode; actions: ReactNode;
}) {
  return (
    <Card className="justify-between gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-pill bg-primary text-on-primary [&_svg]:size-5">{icon}</span>
          <div>
            <h3 className="text-xl font-bold">{title}</h3>
            <p className="text-sm text-muted">{who}</p>
          </div>
        </div>
        <div className="text-sm text-muted">{children}</div>
      </div>
      {actions}
    </Card>
  );
}

export default async function JuryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const failed = (await searchParams).eroare !== undefined;
  const alive = await workerAlive(await createClient()).catch(() => null);
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="ok">Site online</Badge>
          <Badge variant={alive ? "ok" : "warn"}>
            {alive ? "Prelucrarea AI e pornită" : alive === false ? "Prelucrarea AI e în pauză" : "Prelucrarea AI: stare necunoscută"}
          </Badge>
          <Badge>HACKSTAGE 2026 · Fans &amp; Audience</Badge>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-5xl">Clipescu e online. Intră oriunde, dintr-un click.</h1>
        <p className="max-w-3xl text-muted">
          Aplicația e publicată la clipescu.ro și funcționează acum. De pe această pagină intri direct, fără parolă,
          în fiecare parte a ei: ca public, ca un clipper, ca o companie și ca administrator.
        </p>
      </header>

      {failed && (
        <p role="alert" className="rounded-card border border-border bg-surface p-4 text-sm">
          Nu am putut deschide contul. Încearcă din nou peste câteva secunde.
        </p>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="text-2xl font-bold">Alege pe unde intri</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Door icon={<Smartphone aria-hidden />} title="Public" who="Fără cont, de pe telefon, în 30 de secunde"
            actions={
              <div className="grid gap-3 sm:grid-cols-2">
                <Button className="min-h-12 w-full" asChild>
                  <Link href="/join/NOVA1">Intră în campanie <ArrowRight aria-hidden /></Link>
                </Button>
                <Button variant="secondary" className="min-h-12 w-full" asChild>
                  <Link href="/clasament/NOVA1?ecran=1"><MonitorPlay aria-hidden /> Ecranul mare</Link>
                </Button>
              </div>
            }>
            Alegi un nume, pornești un clip și apeși „Am postat”. Apari în clasament, în direct. Invitații joacă doar pe puncte.
          </Door>

          <Door icon={<Scissors aria-hidden />} title="Clipper" who="Cel care editează și postează clipurile"
            actions={
              <div className="grid gap-3 sm:grid-cols-3">
                <Enter account="clipper1">Clipper 1</Enter>
                <Enter account="clipper2" secondary>Clipper 2</Enter>
                <Enter account="clipper3" secondary>Clipper 3</Enter>
              </div>
            }>
            Ia un clip tăiat de AI sau cere un colaj în cuvinte, încarcă versiunea ta finală și vezi verdictul celor 7 reguli,
            punctele, nivelul și câștigul. Trei conturi, ca fiecare membru al juriului să aibă unul.
          </Door>

          <Door icon={<Building2 aria-hidden />} title="Companie" who="Casa de discuri care plătește campania"
            actions={<Enter account="companie">Intră ca firmă</Enter>}>
            Creează o campanie, încarcă o filmare și primește clipuri în aproximativ două minute, aprobă biblioteca,
            verifică clipurile încărcate și vezi scorul și Analytics.
          </Door>

          <Door icon={<ShieldCheck aria-hidden />} title="Administrator" who="Panoul grupului, peste toate companiile"
            actions={<Enter account="admin">Intră ca administrator</Enter>}>
            Vezi toate companiile și campaniile, clipperii, coada de prelucrare și pagina Demo, de unde pornește simulatorul
            de vizualizări. Te rugăm să nu resetezi datele: campania NOVA e folosită în demo-ul de pe scenă.
          </Door>
        </div>
        <p className="text-sm text-muted">
          Ca să schimbi rolul, ieși din contul curent (iconița din dreapta sus) și revino la clipescu.ro/juriu.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <Card className="gap-3">
          <h2 className="text-lg font-semibold">Un test de 5 minute</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>Ca un clipper: deschide „NOVA: Miez de noapte” și apasă „Intră în campanie”.</li>
            <li>La „Ce momente vrei în colajul tău?” scrie „momentele amuzante” și apasă „Fă colajul”.</li>
            <li>Descarcă un clip. E punctul de plecare: clipperul îl editează în felul lui.</li>
            <li>În „Clipurile mele” încarcă versiunea finală, cu descrierea <span className="text-text">NOVA, „Miez de noapte” #ad</span>.</li>
            <li>Încearcă și fără #ad: clipul e respins și vezi motivul, regulă cu regulă.</li>
            <li>Ca o companie: „Campanie nouă”, apoi încarcă o filmare cu vorbire (MP4 sau MOV, cel mult 5 minute și 50 MB).</li>
          </ol>
        </Card>
        <Card className="justify-between gap-3">
          <div className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Ce e real și ce e simulat</h2>
            <p className="text-sm text-muted">
              Reale: tăierea clipurilor, colajele la cerere, verificarea pe 7 reguli, conturile, punctele și clasamentul live.
              Simulate: artiștii, postarea pe rețele, vizualizările și plățile. Tăierea și verificarea rulează pe laptopul
              echipei; dacă un clip așteaptă peste două minute, spune-ne și repornim.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button variant="secondary" className="min-h-12 w-full" asChild>
              <a href="/Clipescu-prezentare.pdf"><FileText aria-hidden /> Prezentarea (PDF)</a>
            </Button>
            <Button variant="secondary" className="min-h-12 w-full" asChild>
              <Link href="/">Pagina principală <ArrowRight aria-hidden /></Link>
            </Button>
          </div>
        </Card>
      </section>
    </main>
  );
}

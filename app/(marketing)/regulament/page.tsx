import Link from "next/link";
import { ArrowRight, Check, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { levels } from "@/lib/points/rules";

export const metadata = {
  title: "Regulament",
  description: "Află cum pregătești un clip, ce vizualizări se plătesc, cum contești o decizie și cum câștigi puncte și recompense.",
};

const chapters = [
  ["clip", "Regulile clipului"], ["verificare", "Verificare și contestații"],
  ["plata", "Vizualizări și plată"], ["frauda", "Verificări antifraudă"],
  ["puncte", "Punctaj"], ["niveluri", "Niveluri și limite"], ["scor", "Scorul Superfan"],
];

const checklist = [
  ["Materialul", "Folosește filmările din campania aleasă. Verificarea compară ce se aude în clip cu materialul original."],
  ["Formatul", "Montează pe verticală, cu o durată între 15 și 60 de secunde. Încarcă un fișier MP4 sau MOV de cel mult 50 MB."],
  ["Creditele", "Trece în descriere numele artistului și titlul piesei, dacă există, așa cum apar în campanie."],
  ["Publicitatea", "Include #ad sau #publicitate în descriere."],
  ["Sensul", "Păstrează sensul celor spuse de artist. Nu tăia o replică astfel încât să transmită alt mesaj."],
  ["Conținutul", "Evită alte mărci, politica și atacurile la persoană, atât în clip, cât și în descriere."],
  ["Originalitatea", "Alege o secvență diferită. O suprapunere de peste 80% cu un clip aprobat anterior pentru tine în aceeași campanie este considerată dublură."],
];

const scoring = [
  ["Vizualizări verificate", "+1", "La fiecare 100 de vizualizări ale unui clip publicat. Punctele se adaugă cât timp clipul strânge vizualizări, fără plafon."],
  ["Aprobat din prima", "+50", "La aprobare, dacă clipul trece fără o respingere anterioară."],
  ["Clip valid", "Variabil", "Primești o singură dată punctele afișate pe cardul campaniei când clipul aprobat atinge pragul de vizualizări verificate."],
  ["3 zile la rând", "×1,2", "Ai publicat câte un clip aprobat în fiecare zi. Bonusul se dă la miezul nopții, pentru punctele din ziua încheiată, începând cu a treia zi."],
  ["7 zile la rând", "×1,5", "Din ziua a șaptea se aplică acest multiplicator în locul celui de la 3 zile, cât timp seria continuă."],
  ["Impact", "+25%", "La finalul campaniei, dacă scorul tău superfan din campanie depășește mediana ei."],
  ["Încălcare", "−100", "Clipul este respins pentru schimbarea sensului sau conținut interzis. Penalizarea se aplică o dată pe clip."],
  ["Misiuni", "Variabil", "Primești punctajul afișat când revendici misiunea îndeplinită."],
];

const section = "scroll-mt-8 space-y-4 border-t border-border pt-8 leading-relaxed text-text/85";
const heading = "text-2xl font-bold tracking-tight text-text sm:text-3xl";

export default function RulesPage() {
  return (
    <main id="sus" className="mx-auto w-full max-w-6xl space-y-10 px-4 py-6 sm:px-8 sm:py-10">
      <nav aria-label="Principal" className="flex items-center justify-between gap-4">
        <Link href="/" className="text-xl font-bold tracking-tight">Clipescu</Link>
        <Button asChild size="sm" variant="secondary"><Link href="/campanii">Campanii</Link></Button>
      </nav>
      <PageHeader title="Regulament" description="De la primul montaj la prima recompensă." />
      <div className="grid items-start gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
        <nav aria-label="Cuprins" className="flex flex-wrap gap-x-5 gap-y-3 text-sm lg:sticky lg:top-8 lg:flex-col">
          {chapters.map(([id, title], index) => (
            <a key={id} href={"#" + id} className="flex items-baseline gap-2 hover:text-primary">
              <span aria-hidden className="text-xs text-primary tabular-nums">0{index + 1}</span> {title}
            </a>
          ))}
        </nav>
        <div className="min-w-0 space-y-10">
          <section id="clip" className={section}>
            <h2 className={heading}>Cele 7 reguli ale clipului</h2>
            <p>Intră în campanie sau apasă „Aplică la campanie” dacă este nevoie de aprobare.
              După acceptare poți descărca un clip, cere un colaj din momentele filmării sau încărca montajul tău.
              Ai cel mult trei cereri de colaj pe zi în fiecare campanie.</p>
            <ul className="space-y-3">
              {checklist.map(([title, copy]) => (
                <li key={title} className="flex items-start gap-3">
                  <Check className="mt-1 size-5 shrink-0 text-primary" aria-hidden />
                  <p><strong className="text-text">{title}.</strong> {copy}</p>
                </li>
              ))}
            </ul>
          </section>

          <section id="verificare" className={section}>
            <h2 className={heading}>Verificare și contestații</h2>
            <p>Încarcă versiunea finală cu descrierea și platforma aleasă. Dacă toate regulile sunt respectate,
              poți publica. Adaugă linkul postării în „Clipurile mele” și apasă „Am postat”.</p>
            <p>O regulă încălcată duce la respingere. Găsești motivul și verificările pe cardul clipului.
              „Neclar” înseamnă că AI-ul nu a putut decide. Dacă nu există o încălcare confirmată, echipa verifică manual clipul.</p>
            <p>Poți apăsa „Contest decizia” o singură dată pentru un clip respins.
              Dacă echipa îl aprobă, se anulează eventuala penalizare de 100 de puncte. Bonusul pentru aprobarea din prima nu se acordă.</p>
          </section>

          <section id="plata" className={section}>
            <h2 className={heading}>Ce vizualizări se plătesc?</h2>
            <p>Fiecare campanie stabilește un tarif, un prag minim și un plafon pe clip. Sub prag ai 0 lei.
              Când atingi pragul, se plătesc toate vizualizările verificate ale clipului aprobat, începând cu prima, până la plafon.</p>
            <Card className="gap-3">
              <h3 className="font-bold text-primary">Exemplu de calcul</h3>
              <p>O campanie oferă 10 lei la 1.000 de vizualizări, cu un prag de 3.000 și un plafon de 500.000 pe clip.</p>
              <dl className="divide-y divide-border tabular-nums">
                {[["2.999", "0"], ["3.000", "30"], ["12.500", "125"], ["600.000", "5.000"]].map(([views, amount]) => (
                  <div key={views} className="flex flex-wrap justify-between gap-2 py-2">
                    <dt>{views} de vizualizări</dt><dd className="font-bold text-primary">{amount} lei</dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm text-muted">Împarți vizualizările plătite la 1.000 și înmulțești cu tariful campaniei.</p>
            </Card>
            <p>Pentru plăți reale peste pragul de verificare, va trebui să conectezi contul pe care ai publicat
              sau să trimiți un export al statisticilor disponibile doar titularului contului.</p>
            <p>În demo, cifrele și câștigurile sunt simulate. Nu se transferă bani.</p>
          </section>

          <section id="frauda" className={section}>
            <h2 className={heading}>Verificări antifraudă</h2>
            <p>Plata unui clip se blochează pentru verificare în oricare dintre situațiile următoare.</p>
            <ul className="list-disc space-y-2 pl-5 marker:text-primary">
              <li>Aprecierile, comentariile și distribuirile însumează mai puțin de 0,5% din vizualizări.</li>
              <li>Între două citiri apar peste 20.000 de vizualizări noi, iar numărul total de interacțiuni rămâne neschimbat.</li>
            </ul>
            <p>Cât timp clipul este marcat „Plată blocată, verificare”, vizualizările sale sunt excluse din calculul plății.</p>
          </section>

          <section id="puncte" className={section}>
            <h2 className={heading}>Cum se acordă punctele</h2>
            <p>Punctele pentru vizualizări se calculează și sub pragul de plată. Bonusul de campanie se acordă doar la atingerea pragului.</p>
            <Table aria-label="Puncte și multiplicatori" className="[&_td]:px-3 [&_th]:px-3">
              <TableHeader><TableRow><TableHead>Condiție</TableHead><TableHead className="text-right">Punctaj</TableHead></TableRow></TableHeader>
              <TableBody>
                {scoring.map(([label, points, detail]) => (
                  <TableRow key={label}>
                    <TableCell><strong className="text-text">{label}</strong><p className="mt-1 text-muted">{detail}</p></TableCell>
                    <TableCell className={"text-right align-top font-bold tabular-nums " +
                      (points.startsWith("−") ? "text-danger" : "text-primary")}>{points}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <p>Bonusul de serie se calculează din punctele zilei pentru vizualizări și pentru clipuri aprobate din prima.
              O zi fără un clip publicat oprește seria. Zilele se schimbă la miezul nopții, ora României.</p>
            <p>Bonusul de impact se calculează o singură dată, din punctele campaniei pentru vizualizări, pentru clipuri
              aprobate din prima și pentru clipuri valide. Clasamentul final ține cont de el.</p>
            <p>Vizualizările marcate pentru verificare antifraudă nu aduc puncte cât timp marcajul este activ.</p>
          </section>

          <section id="niveluri" className={section}>
            <h2 className={heading}>Calitate, nu cantitate</h2>
            <p>Limita de încărcări pe zi te ajută să alegi momentul bun și să montezi cu grijă.
              Un clip aprobat din prima primește 50 de puncte în plus.</p>
            <p>Nivelul tău depinde de totalul punctelor din toate campaniile.
              Fiecare campanie are o limită de încărcări pe zi. La Aur și Platină primești două în plus în fiecare campanie.</p>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {levels.map(({ name, min }) => (
                <li key={name} className="rounded-card border border-border p-3">
                  <p className="font-bold text-primary">{name === "Platina" ? "Platină" : name}</p>
                  <p className="text-sm tabular-nums">{min.toLocaleString("ro-RO")} pct.</p>
                </li>
              ))}
            </ul>
            <p>Dacă limita este de 3 clipuri, la Aur și Platină poți încărca 5. Contează toate încărcările,
              inclusiv cele respinse. Ziua se schimbă la miezul nopții, ora Bucureștiului.</p>
            <p>Recompensele cer nivelul și punctajul afișate, în limita stocului. Punctele nu se consumă când revendici
              o recompensă. Recompensele sunt un bonus pe lângă câștiguri.
              Achievements rămân pe profil după deblocare.</p>
          </section>

          <section id="scor" className={section}>
            <h2 className={heading}>Scorul Superfan</h2>
            <p>Fiecare clip primește un scor de la 0 la 100. În clasamentul campaniei vezi media scorurilor tale.</p>
            <ul className="list-disc space-y-2 pl-5 marker:text-primary">
              <li><strong>Impact · 50%.</strong> Contribuția estimată la creșterea rezultatelor campaniei, în funcție de ponderea vizualizărilor clipului.</li>
              <li><strong>Reacție · 30%.</strong> Contează comentariile pozitive, cele care menționează artistul sau citează versuri și distribuirile la 1.000 de vizualizări.</li>
              <li><strong>Consecvență · 20%.</strong> Contează aprobările din prima și zilele active din ultimele șapte zile, în proporții egale.</li>
            </ul>
          </section>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border py-8">
            <Button asChild><Link href="/campanii">Alege o campanie <ArrowRight aria-hidden /></Link></Button>
            <a href="#sus" className="inline-flex items-center gap-1 text-sm text-muted hover:text-primary">Sus <ChevronUp size={18} aria-hidden /></a>
          </div>
        </div>
      </div>
    </main>
  );
}

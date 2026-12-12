import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Clapperboard, Gift, Plus, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { CampaignCard } from "../(clipper)/campanii/campaign-card";
import { rewardTitle } from "../(clipper)/recompense/title";
import { landingData, type Landing } from "./data";
import { Earnings } from "./earnings";
import { LiveNumbers, TopFive } from "./live";

const heading = "text-4xl leading-[1.05] font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl";
const container = "mx-auto w-full max-w-7xl px-4 sm:px-8";

const steps = [
  ["Alegi o campanie", "Vezi ce artist îți place și cât plătește campania. Ia un clip din bibliotecă sau descrie momentul pe care vrei să ți-l găsească AI-ul."],
  ["Postezi clipul tău", "Editează unde îți place. Încarcă varianta finală în Clipescu. După aprobare, publică pe TikTok, Instagram sau YouTube și adaugă linkul."],
  ["Câștigi la vizualizări", "Când clipul atinge pragul campaniei, se iau în calcul vizualizările verificate de la prima până la plafon. În panou vezi suma și punctele."],
];

function HowItWorks() {
  return (
    <>
      <section className="grid items-end gap-6 pt-16 sm:pt-24 lg:grid-cols-[3fr_2fr] lg:gap-16">
        <h2 className={heading}>Faci clipuri oricum.<br /><span className="text-primary">Acum sunt plătite.</span></h2>
        <p className="max-w-lg text-lg leading-relaxed text-muted">
          Știi exact ce replică ar trimite prietenii tăi mai departe? Artiștii îți dau filmările.
          Tu alegi momentul, îi dai ritmul tău și poți câștiga bani și bilete.
        </p>
      </section>
      <section aria-labelledby="how-it-works" className="py-12 sm:py-16">
        <h2 id="how-it-works" className="sr-only">Cum funcționează</h2>
        <ol className="grid gap-8 md:grid-cols-3 md:gap-6">
          {steps.map(([title, copy], i) => (
            <li key={title} className="space-y-3">
              <div aria-hidden className="flex items-center gap-4 text-sm font-bold text-primary tabular-nums">
                <span>0{i + 1}</span>
                <span className="h-3 flex-1 border-x-2 border-primary bg-[repeating-linear-gradient(90deg,transparent_0_10px,var(--color-border)_10px_12px)]" />
              </div>
              <h3 className="text-2xl font-semibold tracking-tight">{title}</h3>
              <p className="leading-relaxed text-muted">{copy}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

function Campaigns({ cards, memberships, numbers, canParticipate }: Landing) {
  return (
    <section id="campanii" className="scroll-mt-6 space-y-8 border-t border-border py-16 sm:py-20">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h2 className={heading}>Campanii active</h2>
        <Button asChild variant="secondary">
          <Link href="/campanii">Vezi toate campaniile <ArrowUpRight aria-hidden /></Link>
        </Button>
      </div>
      {cards.length ? (
        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {cards.map((campaign) => (
            <li key={campaign.id} className="min-w-0">
              <CampaignCard campaign={campaign} status={memberships[campaign.id]} canParticipate={canParticipate} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Clapperboard} title={numbers.active === null
          ? "Nu am putut încărca lista campaniilor." : "Momentan nu sunt campanii active."}
          description="Lista se actualizează automat." />
      )}
    </section>
  );
}

function Rewards({ cards, rewards }: Landing) {
  return (
    <section id="castiguri" className="border-y border-border bg-surface/40">
      <div className={container + " grid items-start gap-8 py-16 lg:grid-cols-2 lg:gap-x-20 lg:py-24"}>
        <div className="space-y-5">
          <h2 className={heading}>Bani pentru clipuri.<br /><span className="text-primary">Bilete din puncte.</span></h2>
          <p className="max-w-xl text-lg leading-relaxed text-muted">
            Fiecare campanie are un tarif la 1.000 de vizualizări. După prag, fiecare vizualizare verificată
            contează, inclusiv cele dinaintea pragului. În demo, câștigurile sunt simulate.
          </p>
        </div>
        {cards.length > 0 && (
          <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <Earnings campaigns={cards.map(({ id, title, min_views_threshold, max_paid_views_per_clip, rate_per_1k_ron, campaign_points }) =>
              ({ id, title, min_views_threshold, max_paid_views_per_clip, rate_per_1k_ron, campaign_points }))} />
          </div>
        )}
        <div className="space-y-4">
          <h3 className="flex items-center gap-2 text-xl font-semibold">
            <Gift aria-hidden className="text-primary" /> Bonusuri pentru clipuri bune
          </h3>
          <p className="text-muted">Aduni puncte din clipuri și misiuni. Poți revendica recompense în limita stocului, fără să pierzi din câștiguri.</p>
          {rewards.length ? (
            <ul className="divide-y divide-border border-y border-border">
              {rewards.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0 wrap-anywhere">
                    <p className="font-semibold">{rewardTitle(item.title)}</p>
                    <p className="text-sm text-muted">Nivel {item.min_level === "Platina" ? "Platină" : item.min_level}</p>
                  </div>
                  <span className="shrink-0 font-semibold text-primary tabular-nums">{item.cost_points.toLocaleString("ro-RO")} pct.</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">În funcție de campanie, poți primi tricouri, bilete de o zi, abonamente sau o întâlnire cu artistul.</p>}
        </div>
      </div>
    </section>
  );
}

function Quality({ featured }: Pick<Landing, "featured">) {
  return (
    <section className="grid items-center gap-8 py-16 sm:py-24 lg:grid-cols-[3fr_2fr] lg:gap-16">
      <div className="space-y-5">
        <h2 className={heading}>Calitate, nu cantitate.</h2>
        <p className="max-w-xl text-lg leading-relaxed text-muted">
          Fiecare campanie are o limită zilnică de încărcări. Alege momente diferite și verifică montajul înainte să-l trimiți.
          La Aur și Platină ai două încărcări în plus. Limita se reia la miezul nopții, ora Bucureștiului.
        </p>
        <Link href="/regulament" className="inline-flex items-center gap-2 font-semibold text-primary hover:underline">
          Citește regulamentul <ArrowRight size={18} aria-hidden />
        </Link>
      </div>
      {featured && (
        <div className="flex items-center gap-6 border-l-2 border-primary pl-6">
          <strong className="text-8xl leading-none font-extrabold tracking-tighter text-primary lg:text-9xl">
            {String(featured.daily_submission_cap).padStart(2, "0")}
          </strong>
          <div className="min-w-0 space-y-1">
            <p className="text-xl font-semibold">{featured.daily_submission_cap === 1 ? "clip" : "clipuri"} pe zi</p>
            <p className="text-muted wrap-anywhere">{featured.title}</p>
            <p className="text-sm text-muted">Aur și Platină · {featured.daily_submission_cap + 2} pe zi</p>
          </div>
        </div>
      )}
    </section>
  );
}

function Questions({ featured }: Pick<Landing, "featured">) {
  const questions = [
    ["Cât câștig?", "Tariful și plafonul sunt afișate în fiecare campanie. Înmulțești vizualizările plătite cu tariful și împarți la 1.000. Sub pragul minim, câștigul este zero."],
    ["Când sunt plătit?", "Vezi câștigul în panou după ce clipul aprobat atinge pragul de vizualizări verificate. În demo, sumele sunt simulate și nu se fac transferuri de bani."],
    ["Ce reguli trebuie să respect?", "Folosește materialul campaniei, în format vertical, cu o durată de 15–60 de secunde. Scrie artistul, piesa și #ad sau #publicitate în descriere. Păstrează sensul replicilor și evită dublurile, alte mărci, politica și atacurile la persoană."],
    ["Câte clipuri pot încărca pe zi?", (featured
      ? "În campania „" + featured.title + "” limita este de " + featured.daily_submission_cap + (featured.daily_submission_cap === 1 ? " clip. " : " clipuri. ")
      : "") + "Limita se aplică separat în fiecare campanie. La nivelurile Aur și Platină primești două încărcări în plus pe zi."],
    ["De ce a fost respins clipul meu?", "Deschide „Clipurile mele” din campanie. Vezi motivul și rezultatul fiecărei verificări. Dacă decizia ți se pare greșită, apasă „Contest decizia” pentru o verificare de către echipă."],
    ["Am nevoie de urmăritori?", "Poți începe cu un cont nou. Contează vizualizările verificate ale clipului. La campaniile cu aprobare, trimite o cerere și așteaptă răspunsul organizatorului."],
  ];
  return (
    <section className="grid items-start gap-8 border-t border-border py-16 lg:grid-cols-[2fr_3fr] lg:gap-16 lg:py-24">
      <h2 className={heading}>Întrebări frecvente</h2>
      <div className="divide-y divide-border border-y border-border">
        {questions.map(([question, answer]) => (
          <details key={question} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-semibold hover:text-primary [&::-webkit-details-marker]:hidden">
              {question}
              <Plus aria-hidden className="size-5 shrink-0 text-primary transition-transform duration-150 group-open:rotate-45 motion-reduce:transition-none" />
            </summary>
            <p className="max-w-prose pb-6 leading-relaxed text-muted">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export async function LandingSections() {
  const data = await landingData();
  const { featured, initial, awards } = data;
  return (
    <>
      <LiveNumbers numbers={data.numbers} />
      <div className={container}>
        <HowItWorks />
        <Campaigns {...data} />
      </div>
      <Rewards {...data} />
      <div className={container}>
        <Quality featured={featured} />
        {featured ? <TopFive key={featured.id} campaign={{ id: featured.id, title: featured.title, code: featured.code }}
          initial={initial} awards={awards} /> : (
          <section aria-label="Top 5 clipperi" className="border-t border-border py-12">
            <EmptyState icon={Trophy} title="Clasamentul va apărea odată cu prima campanie activă." />
          </section>
        )}
        <Questions featured={featured} />
      </div>
      <section className="relative isolate overflow-hidden bg-primary text-on-primary">
        <div aria-hidden className="absolute -inset-y-4 right-0 -z-10 w-1/3 -skew-x-12 bg-[repeating-linear-gradient(90deg,transparent_0_34px,var(--color-bg)_34px_38px)] opacity-10" />
        <div className={container + " flex flex-wrap items-center justify-between gap-8 py-16 sm:py-24"}>
          <h2 className={heading + " max-w-2xl"}>Intră în prima campanie.</h2>
          <Button asChild size="lg" variant="secondary" className="bg-bg text-text">
            <Link href="/campanii">Alege o campanie <ArrowDownRight aria-hidden /></Link>
          </Button>
        </div>
      </section>
    </>
  );
}

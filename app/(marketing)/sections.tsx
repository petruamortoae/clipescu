import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clapperboard, Plus, Shirt, Star, Ticket, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { countOf } from "@/lib/analytics/labels";
import { cn } from "@/lib/utils";
import { rewardThreshold, rewardTitle } from "../(clipper)/recompense/title";
import { Brushed, Kicker, Logo, container, heading, quantity } from "./brand";
import { ClipperId } from "./clipper-id";
import { landingData, type Landing } from "./data";
import { Earnings } from "./earnings";
import { LiveNumbers, TopFive } from "./live";

const section = "scroll-mt-6 py-16 sm:py-20 lg:py-28";
const copy = "max-w-xl text-lg leading-relaxed text-pretty text-muted";

const steps = [
  ["Alegi o campanie", "Verifici tariful și regulile. Iei o secvență din bibliotecă sau descrii ce momente vrei, iar AI-ul le taie din filmare și le lipește."],
  ["Editezi și postezi", "Montezi vertical, între 15 și 60 de secunde. Trimiți clipul la aprobare, îl publici pe TikTok, Reels sau Shorts și adaugi linkul."],
  ["Câștigi din vizualizări", "După ce atingi pragul campaniei, se iau în calcul și primele vizualizări verificate. Vezi suma și punctele în panou."],
];

function HowItWorks() {
  return (
    <section id="cum" aria-labelledby="cum-titlu" className={section}>
      <Kicker>Cum funcționează</Kicker>
      <div className="mt-6 mb-12 grid items-end gap-5 lg:mb-16 lg:grid-cols-[3fr_2fr] lg:gap-16">
        <h2 id="cum-titlu" className={heading}>Ai prins <span className="text-primary">momentul?</span></h2>
        <p className={copy}>
          <strong className="text-text">Faci clipuri oricum. Acum sunt plătite.</strong>{" "}
          Un refren pe care îl cânți și mâine. O replică pe care ai trimis-o deja prietenilor.
          Tu alegi ce merită să ajungă în feed.
        </p>
      </div>
      <ol className="grid gap-10 md:grid-cols-3 md:gap-8 lg:gap-14">
        {steps.map(([title, text], i) => (
          <li key={title}>
            <div aria-hidden className="mb-4 flex items-center gap-4">
              <b className={cn("text-3xl font-extrabold tracking-tight", ["text-accent", "text-primary", "text-text"][i])}>0{i + 1}</b>
              <i className="h-3 flex-1 bg-[repeating-linear-gradient(90deg,var(--color-text)_0_1px,transparent_1px_9px)] opacity-35" />
              <Image src={`/landing/pas-${i + 1}.webp`} alt="" width={180} height={180} unoptimized className="size-16" />
            </div>
            <h3 className="text-2xl font-bold tracking-tight lg:text-3xl">{title}</h3>
            <p className="mt-3 max-w-[42ch] leading-relaxed text-muted">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

// Portraits of the demo artists. Another campaign shows its own cover, or its code.
const portraits: Record<string, string> = { NOVA1: "nova", RADU1: "radu", ILIN1: "ilinca" };

function Campaigns({ cards, memberships, numbers }: Landing) {
  return (
    <section id="campanii" aria-labelledby="campanii-titlu" className={cn(section, "border-t border-border")}>
      <div className="mb-10 flex flex-wrap items-end justify-between gap-5 lg:mb-14">
        <h2 id="campanii-titlu" className={heading}>Campanii <Brushed>active</Brushed></h2>
        <Link href="/campanii" className="inline-flex items-center gap-2 font-semibold text-primary hover:underline">
          Vezi toate campaniile <ArrowUpRight size={18} aria-hidden />
        </Link>
      </div>
      {cards.length ? (
        <ul className="grid gap-10 sm:grid-cols-3 sm:gap-5 lg:gap-6">
          {cards.map((campaign) => {
            const portrait = portraits[campaign.code];
            const src = portrait ? `/landing/${portrait}.webp` : campaign.cover_url;
            return (
              <li key={campaign.id} className="min-w-0">
                <Link href={`/campanii/${campaign.id}`} className="group block">
                  <div className="relative isolate flex aspect-[1.26] items-end overflow-hidden bg-linear-to-br from-accent to-bg">
                    <span aria-hidden className="p-5 text-6xl font-extrabold tracking-tighter text-text/25">{campaign.code}</span>
                    {src && (
                      <Image src={src} alt="" fill unoptimized sizes="(min-width: 40rem) 33vw, 100vw"
                        className="object-cover transition-transform duration-350 group-hover:scale-105 motion-reduce:transform-none motion-reduce:transition-none" />
                    )}
                  </div>
                  <h3 className="mt-4 flex items-center justify-between gap-3 text-4xl font-extrabold tracking-[-0.04em] group-hover:text-primary sm:text-2xl lg:text-5xl">
                    <span className="min-w-0 wrap-anywhere">{campaign.artist_name}</span>
                    <ArrowUpRight aria-hidden className="size-[0.85em] shrink-0 text-primary transition-transform duration-200 group-hover:rotate-45 motion-reduce:transition-none" />
                  </h3>
                  <p className="mt-1 text-lg text-text/80 wrap-anywhere">{campaign.track_title || campaign.title}</p>
                  <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
                    <span>{quantity(campaign.rate_per_1k_ron, "leu", "lei")} la 1.000 de vizualizări</span>
                    {memberships[campaign.id] === "accepted" ? <span className="text-primary">Ești înscris</span>
                      : campaign.requires_approval && <span className="text-warn">Cu aprobare</span>}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState icon={Clapperboard} title={numbers.active === null
          ? "Nu am putut încărca lista campaniilor." : "Momentan nu sunt campanii active."}
          description="Lista se actualizează automat." />
      )}
    </section>
  );
}

function Calculator({ cards }: Pick<Landing, "cards">) {
  if (!cards.length) return null;
  return (
    <section id="calculator" aria-labelledby="calculator-titlu" className={cn(section, "bg-light text-on-primary")}>
      <div className={cn(container, "grid items-center gap-10 lg:grid-cols-[5fr_6fr] lg:gap-20")}>
        <div>
          <Kicker dark>Calculator de câștiguri</Kicker>
          <h2 id="calculator-titlu" className={cn(heading, "my-6")}>
            Cât face<br />un clip<span className="[text-shadow:0.06em_0.05em_var(--color-accent)]">?</span>
          </h2>
          <p className="max-w-xl text-lg leading-relaxed text-pretty">
            Alege artistul și mută cursorul. Sub pragul campaniei strângi doar puncte. După prag primești bani
            pentru toate vizualizările verificate, de la prima până la plafon.
          </p>
          <p className="mt-4 text-sm">Calcul după regulile campaniilor demo. Sumele sunt simulate.</p>
        </div>
        <Earnings campaigns={cards.map(({ id, artist_name, min_views_threshold, max_paid_views_per_clip, rate_per_1k_ron, campaign_points }) =>
          ({ id, artist_name, min_views_threshold, max_paid_views_per_clip, rate_per_1k_ron, campaign_points }))} />
      </div>
    </section>
  );
}

const passColors = ["bg-primary", "bg-accent sm:-rotate-2 z-1", "bg-light", "bg-primary"];

function Rewards({ rewards }: Pick<Landing, "rewards">) {
  return (
    <section id="recompense" aria-labelledby="recompense-titlu" className={section}>
      <div className="grid items-center gap-10 lg:grid-cols-[5fr_6fr] lg:gap-20">
        <div>
          <Kicker>Recompense</Kicker>
          <h2 id="recompense-titlu" className={cn(heading, "my-6")}>
            Din feed<br /><span className="text-primary">în primul rând.</span>
          </h2>
          <p className={copy}>
            Aduni puncte din clipuri și misiuni. Când ai nivelul și punctajul cerute, revendici
            recompensa, în limita stocului. Punctele și banii îți rămân.
          </p>
        </div>
        {rewards.length ? (
          <ul className="grid gap-3">
            {rewards.slice(0, 4).map((item, i) => {
              const Icon = /tricou|hanorac|merch/i.test(item.title) ? Shirt : /bilet/i.test(item.title) ? Ticket : Star;
              // The same threshold as on /recompense, where it is also enforced.
              const threshold = rewardThreshold(item.min_level, item.cost_points);
              return (
                <li key={item.id} className={cn("ticket relative flex min-h-28 items-center gap-4 py-5 pr-[30%] pl-[6%] text-on-primary sm:gap-7", passColors[i])}>
                  <Icon aria-hidden strokeWidth={1.75} className="size-10 shrink-0 sm:size-13" />
                  <div className="min-w-0">
                    <h3 className="text-lg leading-tight font-bold tracking-tight text-balance sm:text-2xl">{rewardTitle(item.title)}</h3>
                    <p className="mt-1.5 text-sm font-medium tabular-nums">
                      {item.min_level === "Platina" ? "Platină" : item.min_level}
                      {threshold !== null && " · de la " + countOf(threshold, "puncte")}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <p className={copy}>În funcție de campanie, poți primi tricouri, bilete de o zi, abonamente sau o întâlnire cu artistul.</p>}
      </div>
    </section>
  );
}

function Questions({ featured }: Pick<Landing, "featured">) {
  const questions = [
    ["Cât pot câștiga dintr-un clip?", "Fiecare campanie își afișează tariful, pragul și plafonul. Înmulțești vizualizările plătite cu tariful și împarți la 1.000. Sub prag, câștigul este zero."],
    ["Când primesc banii?", "Vezi câștigul în panou după ce clipul aprobat și publicat atinge pragul de vizualizări verificate. În demo, sumele sunt simulate și nu se fac transferuri de bani."],
    ["Ce trebuie să includă clipul?", "Folosește filmările campaniei și montează vertical, între 15 și 60 de secunde. Scrie artistul, piesa și #ad sau #publicitate în descriere. Publică doar după aprobare."],
    ["Câte clipuri pot trimite pe zi?", (featured
      ? `În campania „${featured.title}” poți trimite ${quantity(featured.daily_submission_cap, "clip", "clipuri")} pe zi. ` : "") +
      "Limita se aplică separat în fiecare campanie. La nivelurile Aur și Platină ai încă două pe zi. Limita se reia la miezul nopții, ora Bucureștiului."],
    ["Ce fac dacă îmi este respins clipul?", "Deschide „Clipurile mele” din campanie. Vezi motivul și rezultatul fiecărei verificări. Poți corecta montajul sau poți cere o nouă verificare prin „Contest decizia”."],
    ["Am nevoie de un anumit număr de urmăritori?", "Nu. Poți începe cu un cont nou, pentru că se iau în calcul vizualizările verificate ale clipului. La campaniile cu aprobare trimiți mai întâi o cerere."],
  ];
  return (
    <section id="intrebari" aria-labelledby="intrebari-titlu"
      className={cn(section, "grid items-start gap-8 border-t border-border lg:grid-cols-[5fr_6fr] lg:gap-20")}>
      <h2 id="intrebari-titlu" className={heading}>Întrebări<br /><span className="text-primary">frecvente.</span></h2>
      <div>
        {questions.map(([question, answer]) => (
          <details key={question} className="group border-b border-border">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg leading-tight font-semibold hover:text-primary sm:text-xl [&::-webkit-details-marker]:hidden">
              {question}
              <Plus aria-hidden className="size-6 shrink-0 text-primary transition-transform duration-150 group-open:rotate-45 motion-reduce:transition-none" />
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
  const { featured, cards, boards } = data;
  return (
    <>
      <LiveNumbers numbers={data.numbers} />
      <div className={container}>
        <HowItWorks />
        <Campaigns {...data} />
      </div>
      <Calculator cards={cards} />
      <div className={container}><Rewards rewards={data.rewards} /></div>
      <ClipperId />
      <div className={container}>
        {featured ? (
          <TopFive campaigns={cards.map(({ id, code, artist_name, daily_submission_cap }) =>
            ({ id, code, artist_name, daily_submission_cap }))} boards={boards} />
        ) : (
          <section id="clasament" aria-label="Top 5 clipperi" className={section}>
            <EmptyState icon={Trophy} title={data.numbers.active === null
              ? "Nu am putut încărca clasamentul." : "Clasamentul va apărea odată cu prima campanie activă."} />
          </section>
        )}
        <Questions featured={featured} />
      </div>
      <section className="bg-primary text-on-primary">
        <div className={cn(container, "flex flex-wrap items-center justify-between gap-8 py-14 sm:py-20")}>
          <h2 className={heading}>Intră în prima campanie.</h2>
          <Button asChild size="lg" variant="secondary" className="border-bg bg-bg text-text hover:bg-surface hover:text-primary focus-visible:outline-bg">
            <Link href="/campanii">Alege artistul <ArrowUpRight aria-hidden /></Link>
          </Button>
        </div>
      </section>
      <footer className={cn(container, "flex flex-wrap items-center gap-x-8 gap-y-4 py-9 text-sm")}>
        <Logo className="mr-auto" />
        <p className="text-muted max-sm:order-last max-sm:w-full">Demo. Artiști fictivi, fără plăți reale.</p>
        <Link href="#intrebari" className="font-semibold hover:text-primary">Întrebări frecvente</Link>
        <Link href="/regulament" className="inline-flex items-center gap-1.5 font-semibold hover:text-primary">
          Regulament <ArrowRight size={15} aria-hidden />
        </Link>
      </footer>
    </>
  );
}

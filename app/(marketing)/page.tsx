import Link from "next/link";
import { FilmStage } from "@/components/cinematic/film-stage";
import { Button } from "@/components/ui/button";

// Opening scene only: section 1 of the landing page (shared PRD section 7).
// Owner of the remaining sections: Alex (PRD 03, A5.1). Add them after FilmStage.
export default function HomePage() {
  return (
    <main>
      <FilmStage className="flex min-h-[calc(100svh-1.5rem)] flex-col justify-between">
        <header className="pointer-events-none z-10 flex items-center justify-between gap-4 px-4 py-5 sm:px-8 [&_a]:pointer-events-auto">
          <Link href="/" className="font-heading text-xl font-bold tracking-tight">
            Clipescu
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-1">
            <Button asChild variant="ghost" size="sm" className="max-sm:hidden">
              <Link href="/campanii">Campanii</Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="max-sm:hidden">
              <Link href="/regulament">Regulament</Link>
            </Button>
            <Button asChild variant="glass" size="sm">
              <Link href="/login">Intră în cont</Link>
            </Button>
          </nav>
        </header>

        <div className="pointer-events-none z-10 flex flex-col gap-6 px-4 pb-8 sm:px-8 sm:pb-12 [&_a]:pointer-events-auto">
          <h1 className="display-title">
            <span className="cut-line">Taie clipul.</span>{" "}
            <span className="cut-line text-primary [animation-delay:90ms]">Vin banii.</span>
          </h1>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
            <Button asChild size="lg" className="w-fit">
              <Link href="/inregistrare">Începe să tai</Link>
            </Button>
            <p className="max-w-lg text-pretty text-text/80 sm:text-lg">
              Artiștii și festivalurile îți dau filmările. Tu scoți momentul pe care îl dă toată
              lumea mai departe și ești plătit pe vizualizări. Cei mai buni pleacă și cu bilete.
            </p>
          </div>
        </div>
      </FilmStage>
    </main>
  );
}

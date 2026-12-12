import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { FilmStage } from "@/components/cinematic/film-stage";
import { Button } from "@/components/ui/button";
import { alt, contentType, size } from "../opengraph-image";
import { Logo } from "./brand";
import { LandingSections } from "./sections";

const title = "Clipescu: clipuri plătite cu artiștii tăi";
const description = "Alege o campanie, editează un clip cu artistul preferat și publică-l după aprobare. Câștigi la vizualizări verificate și strângi puncte pentru bilete.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  // A page that sets openGraph replaces the whole object of the root layout, and Next adds the
  // image file only to the segment of its own folder (app/). So the image is named here.
  openGraph: {
    type: "website", locale: "ro_RO", siteName: "Clipescu", url: "/", title, description,
    images: [{ url: "/opengraph-image", ...size, alt, type: contentType }],
  },
};

export default function HomePage() {
  return (
    <main>
      <FilmStage className="flex min-h-[calc(100svh-1.5rem)] flex-col justify-between">
        <header className="pointer-events-none z-10 flex items-center justify-between gap-4 px-4 py-5 sm:px-8 [&_a]:pointer-events-auto">
          <Logo />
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
          <h1 className="display-title hero-title">
            <span className="cut-line">Fă clipuri cu artiști.</span>{" "}
            <span className="cut-line text-primary [animation-delay:90ms]">Câștigă din vizualizări.</span>
          </h1>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
            <Button asChild size="lg" className="w-fit">
              <Link href="/inregistrare">Începe acum</Link>
            </Button>
            <p className="max-w-lg text-pretty text-text/80 sm:text-lg">
              Alegi o campanie, montezi un clip scurt și îl postezi pe TikTok, Reels sau Shorts.
              Primești bani pentru vizualizări verificate și puncte pentru bilete la festivaluri.
            </p>
          </div>
        </div>
      </FilmStage>
      <Suspense fallback={
        <p role="status" className="py-8 text-center text-muted">Se încarcă datele campaniilor…</p>
      }>
        <LandingSections />
      </Suspense>
    </main>
  );
}

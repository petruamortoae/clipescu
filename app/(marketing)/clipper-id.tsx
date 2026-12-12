"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowDownToLine, ArrowLeft, ArrowRight, RectangleVertical, Square } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { clipGenerated } from "@/lib/motion/presets";
import { cn } from "@/lib/utils";
import { Kicker, container, heading } from "./brand";

const styles = [["clipper-id", "Clipper ID"], ["spotlight", "Spotlight"], ["sticker-edition", "Sticker Edition"]] as const;
const formats = [["story", "Story", RectangleVertical], ["post", "Postare", Square]] as const;
const choice = "inline-flex h-11 items-center gap-2 rounded-pill border-[1.5px] border-on-primary px-4 font-semibold whitespace-nowrap " +
  "transition-colors hover:bg-on-primary/10 focus-visible:outline-on-primary aria-pressed:bg-on-primary aria-pressed:text-text";
const turn = "pointer-events-auto grid size-11 place-items-center rounded-full bg-on-primary text-text transition-colors " +
  "hover:text-primary focus-visible:outline-on-primary";

export function ClipperId() {
  const [style, setStyle] = useState(2);
  const [format, setFormat] = useState<"story" | "post">("story");
  const [slug, name] = styles[style];
  const file = `/landing/buletin-${slug}-${format}.jpg`;
  const size = format === "story" ? { width: 522, height: 928 } : { width: 712, height: 712 };
  const move = (by: number) => setStyle((current) => (current + by + styles.length) % styles.length);

  return (
    <section id="buletin" aria-labelledby="buletin-titlu" className="overflow-hidden bg-accent py-16 text-on-primary sm:py-20 lg:py-24">
      <div className={cn(container, "grid items-center gap-12 lg:grid-cols-[5fr_6fr] lg:gap-20")}>
        <div>
          <Kicker dark>În curând</Kicker>
          <h2 id="buletin-titlu" className={cn(heading, "my-6")}>Buletinul<br />clipperului.</h2>
          <p className="max-w-xl text-lg leading-relaxed text-pretty">
            Îți vei putea face buletinul: poza, numele de clipper și trei trofee preferate. Alege un stil
            și vezi exemplul ca Story sau ca postare pătrată.
          </p>
          <div role="group" aria-label="Stilul buletinului" className="mt-8 flex flex-wrap gap-2">
            {styles.map(([key, label], i) => (
              <button key={key} type="button" aria-pressed={i === style} onClick={() => setStyle(i)} className={choice}>{label}</button>
            ))}
          </div>
          <div role="group" aria-label="Formatul imaginii" className="mt-3 flex flex-wrap gap-2">
            {formats.map(([key, label, Icon]) => (
              <button key={key} type="button" aria-pressed={key === format} onClick={() => setFormat(key)} className={choice}>
                <Icon aria-hidden size={17} /> {label}
              </button>
            ))}
          </div>
          <a href={file} download={`Clipescu-${slug}-${format}.jpg`}
            className="mt-7 inline-flex items-center gap-2 font-semibold underline underline-offset-4 hover:no-underline focus-visible:outline-on-primary">
            Descarcă exemplul <ArrowDownToLine aria-hidden size={18} />
          </a>
        </div>
        <div className="relative isolate grid min-h-[28rem] place-items-center sm:min-h-[36rem]">
          <div aria-hidden className="starburst absolute -z-10 aspect-square w-full max-w-[38rem] bg-primary" />
          <div className="rotate-5">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div key={file} variants={clipGenerated} initial="hidden" animate="show">
                <Image src={file} alt={`Exemplu de buletin, stilul ${name}, ${format === "story" ? "format Story" : "postare pătrată"}`}
                  {...size} unoptimized
                  className={cn("w-auto rounded-md shadow-2xl ring-5 ring-on-primary", format === "story" ? "h-[26rem] sm:h-[33rem]" : "h-[17rem] sm:h-[26rem]")} />
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="pointer-events-none absolute inset-x-0 flex justify-between">
            <button type="button" aria-label="Stilul anterior" onClick={() => move(-1)} className={turn}><ArrowLeft aria-hidden size={20} /></button>
            <button type="button" aria-label="Stilul următor" onClick={() => move(1)} className={turn}><ArrowRight aria-hidden size={20} /></button>
          </div>
        </div>
      </div>
    </section>
  );
}

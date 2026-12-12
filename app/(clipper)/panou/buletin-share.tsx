"use client";

import { Download, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { iconPath, isTrophy } from "@/lib/achievements/catalogue";
import { drawBuletin, FORMATS, STYLES, type BuletinAssets, type BuletinData, type BuletinFormat, type BuletinStyle } from "@/lib/buletin/draw";
import { cn } from "@/lib/utils";

type ShareBuletinProps = {
  data: BuletinData;
  avatar: string | null;
  trophies: { code: string; tier: number }[];
};

/** A picture that failed to load is left out: the image is still drawn. */
function load(src: string) {
  return new Promise<HTMLImageElement | null>((done) => {
    const image = new Image();
    // Without this, a picture from the storage would lock the canvas and nothing could be saved.
    image.crossOrigin = "anonymous";
    image.onload = () => done(image);
    image.onerror = () => done(null);
    image.src = src;
  });
}

async function loadAssets(avatar: string | null, trophies: ShareBuletinProps["trophies"], sample: string): Promise<BuletinAssets> {
  const tokens = getComputedStyle(document.documentElement);
  const color = (name: string) => tokens.getPropertyValue(name).trim();
  const font = getComputedStyle(document.body).fontFamily;
  const [portrait, ...icons] = await Promise.all([
    avatar ? load(avatar) : null,
    ...trophies.slice(0, 3).flatMap(({ code, tier }) => isTrophy(code) ? [load(iconPath(code, tier))] : []),
    // The heavy weight is not on the page until something uses it.
    document.fonts.load(`900 100px ${font}`, sample + "BULETINUL CLIPPERULUI 0123456789#").then(() => null, () => null),
  ]);
  return {
    avatar: portrait, trophies: icons.filter((icon): icon is HTMLImageElement => icon !== null), font,
    colors: { lime: color("--color-primary"), pink: color("--color-accent"), light: color("--color-light"), ink: color("--color-bg") },
  };
}

/** "Buletinul Clipperului" as an image, in three styles, for a post or a story. */
export function ShareBuletin({ data, avatar, trophies }: ShareBuletinProps) {
  const [open, setOpen] = useState(false);
  const [style, setStyle] = useState<BuletinStyle>("id");
  const [format, setFormat] = useState<BuletinFormat>("post");
  const [assets, setAssets] = useState<BuletinAssets | null>(null);
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!open) return;
    let current = true;
    loadAssets(avatar, trophies, data.handle).then((loaded) => { if (current) setAssets(loaded); });
    return () => { current = false; };
  }, [open, avatar, trophies, data.handle]);

  useEffect(() => {
    if (open && assets && canvas.current) drawBuletin(canvas.current, style, format, data, assets);
  }, [open, assets, style, format, data]);

  async function file() {
    const blob = await new Promise<Blob | null>((done) => canvas.current?.toBlob(done, "image/png"));
    if (!blob) throw new Error("No image");
    return new File([blob], `buletinul-clipperului-${style}-${format}.png`, { type: "image/png" });
  }
  function save(image: File) {
    const url = URL.createObjectURL(image);
    const link = document.createElement("a");
    link.href = url;
    link.download = image.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  async function act(share: boolean) {
    setBusy(true);
    try {
      const image = await file();
      if (share && navigator.canShare?.({ files: [image] })) {
        await navigator.share({ files: [image], title: "Buletinul Clipperului", text: `${data.handle} pe Clipescu` });
      } else {
        save(image);
        toast.success(share ? "Browserul nu poate distribui imagini. Am descărcat-o." : "Imaginea a fost descărcată.");
      }
    } catch (error) {
      // Closing the share sheet is not an error.
      if (!(error instanceof DOMException && error.name === "AbortError")) toast.error("Nu am putut pregăti imaginea. Încearcă din nou.");
    } finally {
      setBusy(false);
    }
  }

  const size = FORMATS.find((one) => one.id === format)!;
  const choice = "min-h-11 flex-1 rounded-pill border px-3 text-sm font-medium transition-colors";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Share2 aria-hidden />Distribuie buletinul</Button></DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Buletinul Clipperului</DialogTitle>
          <DialogDescription>Alege stilul și formatul, apoi distribuie imaginea.</DialogDescription>
        </DialogHeader>
        <div role="group" aria-label="Stil" className="flex flex-wrap gap-2">
          {STYLES.map(({ id, name }) => (
            <button key={id} type="button" aria-pressed={style === id} onClick={() => setStyle(id)}
              className={cn(choice, style === id ? "border-primary bg-primary text-on-primary" : "border-border text-text hover:border-deep")}>
              {name}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Format" className="flex gap-2">
          {FORMATS.map(({ id, name }) => (
            <button key={id} type="button" aria-pressed={format === id} onClick={() => setFormat(id)}
              className={cn(choice, format === id ? "border-accent bg-accent text-accent-foreground" : "border-border text-text hover:border-deep")}>
              {name}
            </button>
          ))}
        </div>
        <div className="grid place-items-center rounded-card bg-bg p-3">
          <canvas ref={canvas} width={size.width} height={size.height} role="img"
            aria-label={`Buletinul Clipperului pentru ${data.handle}: ${data.points} puncte${data.rank === null ? "" : `, locul ${data.rank} în clasamentul general`}`}
            className={cn("max-h-[52dvh] w-auto max-w-full rounded-lg", !assets && "animate-pulse bg-surface")}
            style={{ aspectRatio: `${size.width} / ${size.height}` }} />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button className="flex-1" disabled={!assets || busy} onClick={() => act(true)}><Share2 aria-hidden />Distribuie</Button>
          <Button className="flex-1" variant="secondary" disabled={!assets || busy} onClick={() => act(false)}><Download aria-hidden />Descarcă</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

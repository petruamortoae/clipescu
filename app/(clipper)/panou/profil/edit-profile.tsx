"use client";

import { Camera, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { AchievementIcon } from "@/components/ui/achievement-icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { LevelRing } from "@/components/ui/level-ring";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { saveProfile } from "./actions";

const SIDE = 384;
const FEATURED = 3;

/** A small square, so that a photo of 10 MB from a phone does not travel. */
async function square(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  canvas.getContext("2d")!.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
  image.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
  if (!blob) throw new Error("No image");
  return blob;
}

type EditProfileProps = {
  name: string; avatar: string | null; bio: string | null; canUpload: boolean; chosen: string[];
  level: string; percent: number;
  trophies: { code: string; title: string; tier: number }[];
};

export function EditProfile(props: EditProfileProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Pencil aria-hidden />Editează</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editează profilul</DialogTitle>
          <DialogDescription>Profilul tău e public.</DialogDescription>
        </DialogHeader>
        <Form {...props} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function Form({ name, avatar, bio, canUpload, chosen, level, percent, trophies, onSaved }: EditProfileProps & { onSaved: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [picture, setPicture] = useState<{ url: string | null; file: Blob | null }>({ url: avatar, file: null });
  const [featured, setFeatured] = useState(chosen.filter((code) => trophies.some((one) => one.code === code)));
  const picker = useRef<HTMLInputElement>(null);
  const bioId = useId();

  async function pick(file: File | undefined) {
    if (!file) return;
    try {
      const small = await square(file);
      setPicture({ url: URL.createObjectURL(small), file: small });
    } catch {
      toast.error("Nu am putut citi poza. Alege un JPG, PNG sau WebP.");
    }
  }
  function submit(form: FormData) {
    form.set("avatar", picture.file ? "new" : picture.url ? "keep" : "remove");
    if (picture.file) form.set("file", picture.file, "avatar.jpg");
    featured.forEach((code) => form.append("featured", code));
    startTransition(async () => {
      const { error } = await saveProfile(form).catch(() => ({ error: "Nu am putut salva. Verifică conexiunea." }));
      if (error) { toast.error(error); return; }
      toast.success("Profil salvat.");
      router.refresh();
      onSaved();
    });
  }
  const full = featured.length >= FEATURED;

  return (
    <form onSubmit={(event) => { event.preventDefault(); submit(new FormData(event.currentTarget)); }} className="flex flex-col gap-6">
      <div className="flex items-center gap-5">
        <LevelRing name={name} level={level} percent={percent} avatar={picture.url} className="size-24" />
        {canUpload ? (
          <div className="flex flex-wrap gap-2">
            <input ref={picker} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Poză de profil"
              onChange={(event) => { void pick(event.target.files?.[0]); event.target.value = ""; }} />
            <Button type="button" variant="secondary" onClick={() => picker.current?.click()}><Camera aria-hidden />Alege poza</Button>
            {picture.url && <Button type="button" variant="ghost" onClick={() => setPicture({ url: null, file: null })}>Scoate poza</Button>}
          </div>
        ) : <p className="text-sm text-muted">Poza de profil e doar pentru conturile cu email.</p>}
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={bioId} className="font-medium">Despre tine</label>
        <Textarea id={bioId} name="bio" maxLength={160} rows={3} defaultValue={bio ?? ""} placeholder="Ce fel de clipuri faci?" />
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 font-medium">Achievements în fruntea profilului ({featured.length} din {FEATURED})</legend>
        {!trophies.length ? <p className="text-sm text-muted">Le alegi după ce deblochezi primul.</p> : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {trophies.map(({ code, title, tier }) => {
              const on = featured.includes(code);
              return (
                <label key={code} className={cn("flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 text-center text-xs has-focus-visible:outline-2",
                  on ? "border-primary bg-bg" : "border-border", full && !on && "cursor-not-allowed opacity-50")}>
                  <input type="checkbox" checked={on} disabled={full && !on} className="sr-only"
                    onChange={() => setFeatured(on ? featured.filter((one) => one !== code) : [...featured, code])} />
                  <AchievementIcon code={code} tier={tier} plain className="size-12" />{title}
                </label>
              );
            })}
          </div>
        )}
        <p className="text-sm text-muted">Fără alegere, apar cele mai înalte trei.</p>
      </fieldset>
      <Button type="submit" disabled={pending}>{pending ? "Se salvează…" : "Salvează"}</Button>
    </form>
  );
}

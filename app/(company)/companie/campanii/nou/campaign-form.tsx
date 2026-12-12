"use client";

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { createCampaign } from "./actions";

export function CampaignForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="grid gap-5 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        startTransition(async () => {
          const { id, error } = await createCampaign(form).catch(() => ({
            id: null,
            error: "Nu am putut salva campania. Verifică conexiunea.",
          }));
          if (id) router.push(`/companie/campanii/${id}/material`);
          else toast.error(error);
        });
      }}
    >
      <Field label="Titlul campaniei" wide>
        <Input name="title" required minLength={3} maxLength={80} placeholder="NOVA: Miez de noapte" />
      </Field>
      <Field label="Artist, festival sau film">
        <Input name="artist_name" required minLength={2} maxLength={60} />
      </Field>
      <Field label="Piesa (opțional)">
        <Input name="track_title" maxLength={80} />
      </Field>
      <Field label="Despre ce e campania" wide>
        <Textarea name="description" maxLength={500} />
      </Field>
      <Field label="Ce vrei să crească">
        <select
          name="result_label"
          className="h-11 w-full rounded-xl border border-border bg-bg px-3 text-base"
        >
          <option value="ascultari">Ascultări</option>
          <option value="bilete">Bilete</option>
          <option value="vizionari trailer">Vizionări de trailer</option>
        </select>
      </Field>
      <Field label="Buget (lei)">
        <Input name="budget_ron" type="number" required min={100} defaultValue={5000} />
      </Field>
      <Field label="Plata la 1.000 de vizualizări (lei)">
        <Input name="rate_per_1k_ron" type="number" required min={1} step="0.5" defaultValue={10} />
      </Field>
      <Field label="Se plătește de la (vizualizări)">
        <Input name="min_views_threshold" type="number" required min={0} defaultValue={3000} />
      </Field>
      <Field label="Clipuri pe zi de la un clipper">
        <Input name="daily_submission_cap" type="number" required min={1} max={20} defaultValue={3} />
      </Field>
      <Field label="Puncte pe clip valid">
        <Input name="campaign_points" type="number" required min={0} max={10000} defaultValue={500} />
      </Field>
      <label className="flex min-h-11 items-center gap-3 sm:col-span-2">
        <input type="checkbox" name="requires_approval" className="size-5 accent-primary" />
        Accept eu fiecare clipper înainte să înceapă
      </label>
      <label className="flex min-h-11 items-start gap-3 sm:col-span-2">
        <input type="checkbox" name="allows_original" className="mt-0.5 size-5 shrink-0 accent-primary" />
        <span>
          Accept și conținut original (UGC)
          <span className="block text-sm text-muted">
            Clipperii pot filma propriile videouri cu piesa, nu doar să taie din filmarea ta. Poți lansa și fără filmare.
          </span>
        </span>
      </label>
      <Button type="submit" disabled={pending} className="sm:col-span-2 sm:w-fit">
        {pending ? "Se salvează…" : "Creează campania"}
      </Button>
    </form>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`flex flex-col gap-2 text-sm font-medium ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      {children}
    </label>
  );
}

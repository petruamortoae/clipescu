"use client";

import { Flag, Rocket } from "lucide-react";
import { useRouter } from "next/navigation";
import { Switch } from "radix-ui";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import type { Tables } from "@/types/database";
import { endCampaign, saveCampaign } from "./actions";
import { campaignSchema } from "./schema";

export type Campaign = Pick<
  Tables<"campaigns">,
  "id" | "status" | "campaign_points" | "requires_approval" | "allows_original" | "min_views_threshold"
>;

/** "1000", "1.000" and "1 000" are the same number here. Anything else is NaN. */
function parsePoints(text: string): number {
  const clean = text.trim().replace(/^(\d{1,3})((?:[. ]\d{3})+)$/, (all) => all.replace(/[. ]/g, ""));
  return /^\d+$/.test(clean) ? Number(clean) : NaN;
}

type LaunchPanelProps = { campaign: Campaign; approved: number };

/**
 * Reward settings and "Lansează campania" (P2.2, P2.5). Once live, the settings and the end.
 * For an ended campaign the panel is shown only while its end is unfinished, to finish it.
 */
export function LaunchPanel({ campaign, approved }: LaunchPanelProps) {
  const router = useRouter();
  const id = useId();
  const [points, setPoints] = useState(String(campaign.campaign_points));
  const [requiresApproval, setRequiresApproval] = useState(campaign.requires_approval);
  const [allowsOriginal, setAllowsOriginal] = useState(campaign.allows_original);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [asking, setAsking] = useState(false);
  const [ending, startEnding] = useTransition();
  const live = campaign.status === "live";
  const ended = campaign.status === "ended";
  const changed =
    parsePoints(points) !== campaign.campaign_points || requiresApproval !== campaign.requires_approval ||
    allowsOriginal !== campaign.allows_original;
  const canLaunch = approved > 0 || allowsOriginal;

  function submit() {
    const input = {
      campaignId: campaign.id,
      points: parsePoints(points),
      requiresApproval,
      allowsOriginal,
      launch: !live,
    };
    const parsed = campaignSchema.safeParse(input);
    setError(parsed.success ? null : parsed.error.issues[0].message);
    if (!parsed.success) return;
    startTransition(async () => {
      const result = await saveCampaign(input).catch(() => ({
        error: "Nu am putut salva. Verifică conexiunea.",
      }));
      if (result.error) toast.error(result.error);
      else toast.success(live ? "Am salvat." : "Campania e live. Clipperii o văd acum.");
      router.refresh();
    });
  }

  function end() {
    startEnding(async () => {
      const result = await endCampaign(campaign.id).catch(() => ({
        error: "Nu am putut încheia campania. Verifică conexiunea.",
      }));
      // The dialog stays open on a failure: a second click finishes the end.
      if (result.error) return void toast.error(result.error);
      setAsking(false);
      toast.success("Campania s-a încheiat. Locurile finale sunt fixe.");
      router.refresh();
    });
  }

  return (
    <Card className="gap-6 p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-bold tracking-tight">
          {ended ? "Încheierea nu s-a terminat." : live ? "Campania e live." : "Gata de lansare?"}
        </h2>
        <p className="text-muted">
          {ended
            ? "Campania s-a oprit, dar bonusul de impact, locurile finale și trofeele nu au fost date încă."
            : live
            ? campaign.allows_original
              ? approved > 0
                ? "Clipperii taie din bibliotecă sau filmează clipuri originale cu piesa."
                : "Clipperii filmează clipuri originale cu piesa."
              : "Clipperii descarcă din bibliotecă doar clipurile aprobate."
            : canLaunch
              ? "Stabilește recompensa și dă drumul clipperilor."
              : "Aprobă cel puțin un clip sau acceptă conținut original ca să poți lansa."}
        </p>
      </div>
      {!ended && <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]"
      >
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-points`} className="font-medium">
            Puncte pe clip valid
          </label>
          <Input
            id={`${id}-points`}
            inputMode="numeric"
            autoComplete="off"
            value={points}
            onChange={(event) => setPoints(event.target.value)}
            aria-invalid={error !== null}
            aria-describedby={`${id}-points-help`}
          />
          <p
            id={`${id}-points-help`}
            role={error ? "alert" : undefined}
            className={error ? "text-sm text-danger" : "text-sm text-muted"}
          >
            {error ??
              `Pentru fiecare clip aprobat care trece de ${campaign.min_views_threshold.toLocaleString("ro-RO")} de vizualizări.`}
          </p>
        </div>
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-approval`} className="font-medium">
              Intrare doar cu acord
            </label>
            <p id={`${id}-approval-help`} className="text-sm text-muted">
              {requiresApproval
                ? "Accepți fiecare clipper înainte să înceapă."
                : "Oricine poate intra imediat în campanie."}
            </p>
          </div>
          <Switch.Root
            id={`${id}-approval`}
            checked={requiresApproval}
            onCheckedChange={setRequiresApproval}
            aria-describedby={`${id}-approval-help`}
            className="relative h-7 w-12 shrink-0 rounded-pill bg-border transition-colors before:absolute before:-inset-2 data-[state=checked]:bg-primary"
          >
            <Switch.Thumb className="block size-5 translate-x-1 rounded-pill bg-text transition-transform data-[state=checked]:translate-x-6 data-[state=checked]:bg-on-primary motion-reduce:transition-none" />
          </Switch.Root>
        </div>
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <label htmlFor={`${id}-original`} className="font-medium">
              Conținut original (UGC)
            </label>
            <p id={`${id}-original-help`} className="text-sm text-muted">
              {allowsOriginal
                ? "Clipperii pot filma și propriile videouri cu piesa. Le aprobi tu la Verificare."
                : "Clipperii postează doar clipuri tăiate din filmarea ta."}
            </p>
          </div>
          <Switch.Root
            id={`${id}-original`}
            checked={allowsOriginal}
            onCheckedChange={setAllowsOriginal}
            aria-describedby={`${id}-original-help`}
            className="relative h-7 w-12 shrink-0 rounded-pill bg-border transition-colors before:absolute before:-inset-2 data-[state=checked]:bg-primary"
          >
            <Switch.Thumb className="block size-5 translate-x-1 rounded-pill bg-text transition-transform data-[state=checked]:translate-x-6 data-[state=checked]:bg-on-primary motion-reduce:transition-none" />
          </Switch.Root>
        </div>
        <Button
          type="submit"
          size={live ? "md" : "lg"}
          variant={live ? "secondary" : "primary"}
          disabled={pending || ending || (live ? !changed : !canLaunch)}
          className="xl:mt-8"
        >
          {!live && <Rocket aria-hidden />}
          {live ? (pending ? "Salvez" : "Salvează") : pending ? "Lansez" : "Lansează campania"}
        </Button>
      </form>}
      {(live || ended) && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
          <p className="text-sm text-muted">
            {ended
              ? "Apasă încă o dată. Ce s-a dat deja nu se dă a doua oară."
              : "Când închei campania, clipperii nu mai pot intra și nu mai pot încărca clipuri."}
          </p>
          <Button variant={ended ? "primary" : "secondary"} disabled={pending || ending} onClick={() => setAsking(true)}>
            <Flag aria-hidden />
            {ended ? "Termină încheierea" : "Încheie campania"}
          </Button>
        </div>
      )}
      <Dialog open={asking} onOpenChange={(open) => !ending && setAsking(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{ended ? "Termini încheierea campaniei?" : "Închei campania?"}</DialogTitle>
            <DialogDescription>
              {ended
                ? "Se dau bonusul de impact și trofeele, iar locurile finale rămân fixe."
                : "Clipperii nu mai pot intra și nu mai pot încărca clipuri. Se dau bonusul de impact și trofeele, iar locurile finale rămân fixe. Campania nu mai poate fi redeschisă."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="ghost" disabled={ending}>Renunță</Button>
            </DialogClose>
            <Button disabled={ending} onClick={end}>
              {ending ? "Se încheie…" : ended ? "Termină" : "Încheie"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

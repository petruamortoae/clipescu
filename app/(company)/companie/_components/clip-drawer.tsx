"use client";

import { Fragment, useTransition } from "react";
import { Check, CircleHelp, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { VideoCard } from "@/components/ui/video-card";
import type { Usual } from "@/lib/analytics/aggregate";
import { count, HOOKS, MOMENTS, percent, PLATFORMS, resultLabel, TRAFFIC } from "@/lib/analytics/labels";
import { ruleLabel } from "@/lib/review/rules";
import { cn } from "@/lib/utils";
import { clearFlag, loadClipDetail, type AudiencePart, type ClipDetail } from "../_lib/clip-detail";
import { RetentionChart } from "./charts";
import { DetailLink } from "./detail-drawer";

const per1000 = (value: number) => count(value * 1000, 1);
const share = (value: number) => percent(value, 1);
const METRICS: {
  key: keyof Usual;
  label: string;
  format: (value: number) => string;
  lowIsGood?: boolean;
}[] = [
  { key: "views", label: "Vizualizări", format: count },
  { key: "skip", label: "Pleacă în 3 secunde", format: percent, lowIsGood: true },
  { key: "completion", label: "Cât se vede din clip", format: percent },
  { key: "avgWatch", label: "Timp mediu de vizionare", format: (value) => `${count(value, 1)} s` },
  { key: "engagement", label: "Interacțiuni", format: share },
  { key: "share", label: "Distribuiri", format: share },
  { key: "save", label: "Salvări", format: share },
  { key: "send", label: "Trimise în privat", format: share },
  { key: "follow", label: "Urmăritori noi la 1.000", format: per1000 },
  { key: "sound", label: "Click pe sunet la 1.000", format: per1000 },
  { key: "score", label: "Scor superfan", format: count },
];

const SENTIMENT: Record<string, { label: string; variant: "ok" | "neutral" | "danger" }> = {
  positive: { label: "Pozitiv", variant: "ok" },
  neutral: { label: "Neutru", variant: "neutral" },
  negative: { label: "Negativ", variant: "danger" },
};

/** A clip title that opens the clip's details from the right. */
export function ClipLink({ id, title }: { id: string; title: string }) {
  return (
    <DetailLink
      title={title}
      description="Comparat cu clipul obișnuit al artistului."
      load={() => loadClipDetail(id)}
      failed="Nu am putut deschide clipul. Încearcă din nou."
      className="line-clamp-2"
    >
      {(detail, reload) => <Detail id={id} detail={detail} reload={reload} />}
    </DetailLink>
  );
}

const AUDIENCE: Record<AudiencePart, { title: string; names?: Record<string, string> }> = {
  age: { title: "Vârstă" },
  gender: { title: "Gen", names: { f: "Femei", m: "Bărbați" } },
  cities: { title: "Orașe" },
  traffic: { title: "De unde vin", names: TRAFFIC },
};

/** Views that look bought hold the payment until a person decides (section 16). */
function Flagged({ id, reload }: { id: string; reload: () => Promise<void> }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col items-start gap-3 rounded-card border border-danger/40 p-4">
      <Badge variant="danger">Plata blocată, verificare</Badge>
      <p className="text-sm text-muted">
        Vizualizările par cumpărate: sunt multe, iar reacțiile aproape lipsesc. Verifică postarea.
        Dacă sunt reale, deblochează plata.
      </p>
      <Button variant="secondary" disabled={pending} onClick={() => start(async () => {
        const { error } = await clearFlag(id).catch(() => ({ error: "Nu am putut debloca plata. Încearcă din nou." }));
        if (error) return void toast.error(error);
        await reload();
        toast.success("Plata este deblocată.");
      })}>
        Deblochează plata
      </Button>
    </div>
  );
}

function Detail({ id: clipId, detail, reload }: { id: string; detail: ClipDetail; reload: () => Promise<void> }) {
  const { own, usual } = detail;
  const tags = [
    PLATFORMS[detail.platform],
    detail.moment && MOMENTS[detail.moment],
    detail.hook && HOOKS[detail.hook],
    detail.seconds !== null && `${count(detail.seconds)} s`,
  ].filter(Boolean);

  return (
    <>
      {detail.suspicious && <Flagged id={clipId} reload={reload} />}
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <Badge key={String(tag)}>{tag}</Badge>
        ))}
      </div>
      {detail.videoUrl && (
        <VideoCard src={detail.videoUrl} poster={detail.posterUrl} title={detail.title} className="w-48" />
      )}

      {detail.retention.length > 4 && (
        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">Unde pleacă oamenii</h3>
          <RetentionChart retention={detail.retention} />
        </section>
      )}

      <table className="w-full text-sm">
        <thead className="text-muted">
          <tr className="border-b border-border">
            <th className="py-2 text-left font-medium">Măsură</th>
            <th className="py-2 text-right font-medium">Clipul</th>
            <th className="py-2 text-right font-medium">Obișnuit</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {METRICS.map(({ key, label, format, lowIsGood }) => {
            const value = own[key];
            const normal = usual[key];
            const better =
              value !== null && normal !== null && value !== normal && value < normal === Boolean(lowIsGood);
            return (
              <tr key={key} className="border-b border-border">
                <td className="py-2">{label}</td>
                <td className={cn("py-2 text-right font-medium", better && "text-primary")}>
                  {value === null ? "–" : format(value)}
                </td>
                <td className="py-2 text-right text-muted">{normal === null ? "–" : format(normal)}</td>
              </tr>
            );
          })}
          <tr>
            <td className="py-2 first-letter:uppercase">
              {resultLabel(detail.resultLabel)} <span className="text-muted">(estimare)</span>
            </td>
            <td className="py-2 text-right font-medium">{own.estimated === null ? "–" : count(own.estimated)}</td>
            <td className="py-2 text-right text-muted">{usual.estimated === null ? "–" : count(usual.estimated)}</td>
          </tr>
          {detail.audience.map(({ part, key, own: value, usual: normal }, i) => (
            <Fragment key={part + key}>
              {part !== detail.audience[i - 1]?.part && (
                <tr className="border-b border-border">
                  <th colSpan={3} scope="colgroup" className="pt-5 pb-2 text-left font-semibold">{AUDIENCE[part].title}</th>
                </tr>
              )}
              <tr className="border-b border-border">
                <td className="py-2">{AUDIENCE[part].names?.[key] ?? key}</td>
                <td className="py-2 text-right font-medium">{percent(value)}</td>
                <td className="py-2 text-right text-muted">{normal === null ? "–" : percent(normal)}</td>
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>

      {detail.verdict && (
        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">Verificarea AI</h3>
          <ul className="flex flex-col gap-2 text-sm">
            {detail.verdict.map(({ rule, pass, detail: text, label }) => (
              <li key={rule} className="flex gap-2">
                {pass ? (
                  <Check aria-label="Trece" className="size-5 shrink-0 text-ok" />
                ) : pass === null ? (
                  <CircleHelp aria-label="Neclar" className="size-5 shrink-0 text-warn" />
                ) : (
                  <X aria-label="Nu trece" className="size-5 shrink-0 text-danger" />
                )}
                <span>
                  {ruleLabel({ rule, label })}: <span className="text-muted">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {detail.comments.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">Ce spun oamenii</h3>
          <ul className="flex flex-col gap-3 text-sm">
            {detail.comments.map(({ id, body, sentiment }) => {
              const mood = sentiment ? SENTIMENT[sentiment] : undefined;
              return (
                <li key={id} className="flex items-start justify-between gap-3">
                  <span className="wrap-anywhere">{body}</span>
                  {mood && <Badge variant={mood.variant}>{mood.label}</Badge>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}

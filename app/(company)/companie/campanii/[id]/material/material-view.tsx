"use client";

import { ArrowRight, Check, RotateCcw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";
import { ClipGrid, ClipTile, clock } from "../_components/clip-grid";
import { useLiveClips } from "../_components/use-live-clips";
import { retrySource, workerBusy } from "./actions";
import { loadSources, stageOf, type Source } from "./data";
import { UploadPanel } from "./upload-panel";

const STEPS = ["Transcriere", "Momente", "Tăiere"];
/** A queued job is normally taken within two seconds. */
const WORKER_LATE_MS = 20_000;
/** No job takes this long: the worker stopped in the middle of it. */
const WORKER_GONE_MS = 10 * 60_000;

const inProgress = (sources: Source[]) =>
  sources.some((source) => ["waiting", "working"].includes(stageOf(source).state));

type MaterialViewProps = { campaignId: string; initialSources: Source[] };

export function MaterialView({ campaignId, initialSources }: MaterialViewProps) {
  const router = useRouter();
  const { data: sources, active, refresh } = useLiveClips(
    campaignId,
    initialSources,
    loadSources,
    inProgress,
  );

  const wasActive = useRef(active);
  useEffect(() => {
    // The campaign status in the header changes when the clips are done.
    if (wasActive.current && !active) router.refresh();
    wasActive.current = active;
  }, [active, router]);

  return (
    <>
      <UploadPanel campaignId={campaignId} compact={sources.length > 0} onUploaded={refresh} />
      {sources.map((source, index) => (
        <SourceSection
          key={source.id}
          campaignId={campaignId}
          source={source}
          number={sources.length - index}
          onRetried={refresh}
        />
      ))}
    </>
  );
}

type SourceSectionProps = {
  campaignId: string;
  source: Source;
  number: number;
  onRetried: () => void;
};

function SourceSection({ campaignId, source, number, onRetried }: SourceSectionProps) {
  const stage = stageOf(source);
  const toApprove = source.clips.filter((clip) => clip.status === "ready").length;
  return (
    <section aria-labelledby={`material-${source.id}`} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={`material-${source.id}`} className="text-2xl font-bold tracking-tight">
          Materialul {number}
        </h2>
        {source.duration_s && (
          <p className="text-sm text-muted">{clock(source.duration_s)} minute de filmare</p>
        )}
      </div>

      <div aria-live="polite" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <p className="text-lg font-semibold">{stage.label}</p>
          <ol className="hidden gap-5 text-sm sm:flex">
            {STEPS.map((step, index) => (
              <li
                key={step}
                className={cn(
                  "flex items-center gap-1.5",
                  index < stage.step ? "text-ok" : index === stage.step ? "text-text" : "text-muted",
                )}
              >
                {index < stage.step && <Check aria-hidden className="size-4" />}
                {step}
              </li>
            ))}
          </ol>
        </div>
        {stage.state !== "done" && <Progress value={stage.percent} aria-label={stage.label} />}
        {stage.state === "done" && toApprove > 0 && (
          <Button asChild className="w-fit">
            <Link href={`/companie/campanii/${campaignId}/biblioteca`}>
              {toApprove === 1 ? "Aprobă clipul" : `Aprobă cele ${toApprove} clipuri`}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        )}
        {/* Some clips could not be cut: the job still ends as done and leaves a note. */}
        {stage.state === "done" && source.job?.type === "auto_clip" && source.job.status === "done" && source.job.error && (
          <p role="status" className="flex items-start gap-2 text-sm text-warn wrap-anywhere">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {source.job.error}
          </p>
        )}
        {stage.state === "waiting" && (
          <Waiting key={source.job?.id} campaignId={campaignId} since={source.job?.created_at} />
        )}
        {stage.state === "working" && <Stuck key={source.job?.id} since={source.job?.started_at} />}
        {stage.state === "failed" && <Failed source={source} onRetried={onRetried} />}
      </div>

      {source.clips.length > 0 && (
        <ClipGrid className="lg:grid-cols-5">
          {source.clips.map((clip) => (
            <li key={clip.id} className="flex">
              <ClipTile clip={clip} />
            </li>
          ))}
        </ClipGrid>
      )}
    </section>
  );
}

/** Tells a busy worker (one job at a time) from one that does not run at all. */
function Waiting({ campaignId, since }: { campaignId: string; since?: string | null }) {
  const [reason, setReason] = useState<"soon" | "busy" | "offline">("soon");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let left = false;
    const check = async () => {
      // Asked on the server: the jobs of other companies are not readable from here.
      const busy = await workerBusy(campaignId).catch(() => null);
      if (left) return;
      if (busy !== null) setReason(busy ? "busy" : "offline");
      timer = setTimeout(check, WORKER_LATE_MS / 2);
    };
    const elapsed = since ? Date.now() - new Date(since).getTime() : 0;
    timer = setTimeout(check, Math.max(0, WORKER_LATE_MS - elapsed));
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [campaignId, since]);

  return (
    <p className={cn("text-sm", reason === "offline" ? "text-warn" : "text-muted")}>
      {
        {
          soon: "În coadă. Pornește în câteva secunde.",
          busy: "În coadă. Pornește după filmarea aflată în lucru.",
          offline: "Încă în coadă. Prelucrarea pornește imediat ce se eliberează un loc. Poți închide pagina: clipurile apar singure.",
        }[reason]
      }
    </p>
  );
}

/** Shown when a job runs for much too long. A restarted worker takes it up again. */
function Stuck({ since }: { since?: string | null }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!since) return;
    const left = Date.parse(since) + WORKER_GONE_MS - Date.now();
    const timer = setTimeout(() => setLate(true), Math.max(0, left));
    return () => clearTimeout(timer);
  }, [since]);
  if (!late) return null;
  return (
    <p className="text-sm text-warn">
      Durează mai mult decât de obicei. Rămâne în coadă, nu trebuie să încarci din nou.
    </p>
  );
}

function Failed({ source, onRetried }: { source: Source; onRetried: () => void }) {
  const [pending, startTransition] = useTransition();
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-danger/40 bg-danger/10 p-4"
    >
      <p className="flex min-w-0 flex-1 basis-64 items-start gap-3 wrap-anywhere">
        <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-danger" />
        {source.job?.error ?? "Prelucrarea s-a oprit."}
      </p>
      <Button
        variant="secondary"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const { error } = await retrySource(source.id).catch(() => ({
              error: "Nu am putut reporni. Verifică conexiunea.",
            }));
            if (error) toast.error(error);
            onRetried();
          })
        }
      >
        <RotateCcw aria-hidden />
        {pending ? "Repornesc" : "Reîncearcă"}
      </Button>
    </div>
  );
}
